BEGIN;
CREATE TABLE platform_users (
  user_id text PRIMARY KEY,
  quota integer NOT NULL DEFAULT 1 CHECK(quota>0),
  suspended boolean NOT NULL DEFAULT false,
  reason text
);
INSERT INTO platform_users(user_id,quota)
SELECT clerk_user_id,count(*)::int FROM memberships WHERE role='OWNER' GROUP BY clerk_user_id;
CREATE TABLE platform_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor text NOT NULL, action text NOT NULL,
 target text NOT NULL, reason text NOT NULL, changes jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX platform_audit_target_created_at_idx ON platform_audit(target,created_at DESC);
CREATE TABLE platform_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX platform_notes_merchant_id_created_at_idx ON platform_notes(merchant_id,created_at DESC);

CREATE FUNCTION public.actor_allowed() RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT NOT EXISTS(SELECT FROM public.platform_users WHERE user_id=current_setting('dima.actor',true) AND suspended)
$$;
REVOKE ALL ON FUNCTION public.actor_allowed() FROM PUBLIC;

-- La lecture d'un commerce suspendu reste limitée à ses membres actifs.
ALTER POLICY member_merchants ON merchants USING (
 EXISTS(SELECT FROM memberships x WHERE x.merchant_id=merchants.id AND x.active
 AND x.clerk_user_id=current_setting('dima.actor',true))
);
CREATE FUNCTION public.shop_writable(shop uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT FROM public.merchants WHERE id=shop AND status='ACTIVE' FOR SHARE)
$$;
REVOKE ALL ON FUNCTION public.shop_writable(uuid) FROM PUBLIC;

CREATE FUNCTION public.creation_room() RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT (SELECT count(*) FROM public.memberships WHERE role='OWNER' AND clerk_user_id=current_setting('dima.actor',true))
   < coalesce((SELECT quota FROM public.platform_users WHERE user_id=current_setting('dima.actor',true)),1)
$$;
REVOKE ALL ON FUNCTION public.creation_room() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.open_merchant(p_name text, p_slug text, p_timezone text)
RETURNS TABLE (result text, merchant_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  actor text := current_setting('dima.actor', true);
  new_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(actor, 101));
  IF NOT public.actor_allowed() THEN RETURN QUERY SELECT 'FORBIDDEN'::text, NULL::uuid; RETURN; END IF;
  PERFORM 1 FROM public.pilot_access WHERE clerk_user_id = actor AND enabled FOR SHARE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'PILOT_REQUIRED'::text, NULL::uuid;
    RETURN;
  END IF;

  IF NOT public.creation_room() THEN RETURN QUERY SELECT 'QUOTA_REACHED'::text, NULL::uuid; RETURN; END IF;
  INSERT INTO public.merchants (name, slug, timezone) VALUES (p_name, p_slug, p_timezone)
    ON CONFLICT (slug) DO NOTHING RETURNING id INTO new_id;
  IF new_id IS NULL THEN
    RETURN QUERY SELECT 'SLUG_TAKEN'::text, NULL::uuid;
    RETURN;
  END IF;

  INSERT INTO public.memberships (merchant_id, clerk_user_id, role) VALUES (new_id, actor, 'OWNER');
  INSERT INTO public.programs (merchant_id) VALUES (new_id);
  RETURN QUERY SELECT 'CREATED'::text, new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_offer(p_slug text)
RETURNS TABLE ("programId" uuid, "merchantName" text, title text, color text, "rewardLabel" text, threshold int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT p.id,m.name,p.title,p.color,p.reward_label,p.threshold
  FROM public.programs p JOIN public.merchants m ON p.merchant_id=m.id
  WHERE m.slug=p_slug AND p.status='ACTIVE' AND public.shop_writable(m.id)
$$;

CREATE OR REPLACE FUNCTION public.issue_card(p_slug text, p_recovery text, p_code text, p_session text)
RETURNS TABLE ("cardId" uuid, "programId" uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH issued AS (
    INSERT INTO public.cards(merchant_id,program_id,recovery_hash,lookup_code)
    SELECT m.id,p.id,p_recovery,p_code
    FROM public.merchants m JOIN public.programs p ON p.merchant_id=m.id
    WHERE m.slug=p_slug AND p.status='ACTIVE' AND public.shop_writable(m.id)
    FOR SHARE OF m,p
    RETURNING id,merchant_id,program_id
  ), opened AS (
    INSERT INTO public.card_sessions(session_hash,merchant_id,card_id,expires_at)
    SELECT p_session,merchant_id,id,now()+interval '90 days' FROM issued
    RETURNING card_id
  )
  SELECT i.id,i.program_id FROM issued i JOIN opened s ON i.id=s.card_id
$$;

CREATE OR REPLACE FUNCTION public.recover_card(p_recovery text, p_session text)
RETURNS TABLE ("cardId" uuid, "programId" uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH eligible AS (
    SELECT c.id,c.merchant_id,c.program_id
    FROM public.cards c JOIN public.merchants m ON m.id=c.merchant_id
    JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
    WHERE c.recovery_hash=p_recovery AND c.status='ACTIVE' AND p.status='ACTIVE'
    FOR SHARE OF c,m,p
  ), opened AS (
    INSERT INTO public.card_sessions(session_hash,merchant_id,card_id,expires_at)
    SELECT p_session,merchant_id,id,now()+interval '90 days' FROM eligible
    RETURNING card_id
  )
  SELECT e.id,e.program_id FROM eligible e JOIN opened s ON e.id=s.card_id
$$;

CREATE OR REPLACE FUNCTION public.read_web_card(p_id uuid, p_session text)
RETURNS TABLE ("cardId" uuid, "programId" uuid, "merchantId" uuid, "merchantName" text, title text,
  color text, "rewardLabel" text, threshold int, balance int, "qrVersion" int, "lookupCode" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT c.id,p.id,m.id,m.name,p.title,p.color,p.reward_label,p.threshold,c.balance,c.qr_version,c.lookup_code
  FROM public.card_sessions s JOIN public.cards c ON (s.merchant_id,s.card_id)=(c.merchant_id,c.id)
  JOIN public.merchants m ON m.id=c.merchant_id
  JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
  WHERE s.session_hash=p_session AND s.card_id=p_id AND s.revoked_at IS NULL AND s.expires_at>now()
    AND c.status='ACTIVE' AND p.status='ACTIVE'
$$;

CREATE OR REPLACE VIEW public.owner_cards WITH (security_barrier=true) AS
  SELECT c.merchant_id,c.id,c.created_at,c.status,right(c.lookup_code,4) AS suffix
  FROM public.cards c JOIN public.merchants m ON m.id=c.merchant_id
  JOIN public.memberships x ON x.merchant_id=m.id
  WHERE x.role='OWNER' AND x.active
    AND x.clerk_user_id=current_setting('dima.actor',true);

CREATE FUNCTION public.check_operation_access() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT public.actor_allowed() OR NOT public.shop_writable(NEW.merchant_id) THEN
   RAISE EXCEPTION 'Restricted' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.check_operation_access() FROM PUBLIC;
CREATE TRIGGER restrict_operations BEFORE INSERT ON operations FOR EACH ROW EXECUTE FUNCTION public.check_operation_access();
COMMIT;
