BEGIN;
ALTER TABLE memberships ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  ADD COLUMN revoked_at timestamptz(6);
CREATE INDEX memberships_merchant_id_active_id_idx ON memberships(merchant_id,active,id);
CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  token_hash text UNIQUE NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_by text NOT NULL,
  expires_at timestamptz(6) NOT NULL DEFAULT (clock_timestamp()+interval '24 hours'),
  consumed_at timestamptz(6),
  revoked_at timestamptz(6),
  created_at timestamptz(6) NOT NULL DEFAULT clock_timestamp(),
  CHECK (consumed_at IS NULL OR revoked_at IS NULL),
  FOREIGN KEY (merchant_id,created_by) REFERENCES memberships(merchant_id,clerk_user_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX invitations_merchant_id_id_idx ON invitations(merchant_id,id);
CREATE INDEX invitations_expires_at_idx ON invitations(expires_at);
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_invitations ON invitations USING (
  EXISTS (SELECT 1 FROM memberships x JOIN merchants m ON m.id=x.merchant_id
    WHERE x.merchant_id=invitations.merchant_id AND m.status='ACTIVE' AND x.active
      AND x.role='OWNER' AND x.clerk_user_id=current_setting('dima.actor',true))
) WITH CHECK (
  created_by=current_setting('dima.actor',true) AND EXISTS (
    SELECT 1 FROM memberships x JOIN merchants m ON m.id=x.merchant_id
    WHERE x.merchant_id=invitations.merchant_id AND m.status='ACTIVE' AND x.active
      AND x.role='OWNER' AND x.clerk_user_id=current_setting('dima.actor',true))
);

-- Projeter uniquement les informations de carte nécessaires au suivi.
CREATE VIEW public.owner_cards WITH (security_barrier=true) AS
  SELECT c.merchant_id,c.id,c.created_at,c.status,right(c.lookup_code,4) AS suffix
  FROM public.cards c JOIN public.merchants m ON m.id=c.merchant_id
  JOIN public.memberships x ON x.merchant_id=m.id
  WHERE m.status='ACTIVE' AND x.role='OWNER' AND x.active
    AND x.clerk_user_id=current_setting('dima.actor',true);

CREATE FUNCTION public.team_members(shop uuid, cursor_id uuid)
RETURNS TABLE (id uuid, "clerkUserId" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT s.id,s.clerk_user_id FROM public.memberships s
  JOIN public.merchants m ON m.id=s.merchant_id
  JOIN public.memberships x ON x.merchant_id=m.id
  WHERE m.id=shop AND m.status='ACTIVE' AND x.role='OWNER' AND x.active
    AND x.clerk_user_id=current_setting('dima.actor',true) AND s.active AND s.role='STAFF'
    AND (cursor_id IS NULL OR s.id>cursor_id)
  ORDER BY s.id LIMIT 11
$$;

-- Toujours verrouiller le commerce avant l'invitation puis l'adhésion.
CREATE FUNCTION public.use_invite(hash_value text, accept_link boolean)
RETURNS TABLE ("merchantId" uuid, name text, result text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE
  actor text := current_setting('dima.actor',true);
  link public.invitations%ROWTYPE;
BEGIN
  IF actor IS NULL OR actor='' THEN RETURN; END IF;
  SELECT m.id,m.name INTO "merchantId",name FROM public.merchants m
    JOIN public.invitations i ON i.merchant_id=m.id
    WHERE i.token_hash=hash_value AND m.status='ACTIVE' FOR SHARE OF m;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO link FROM public.invitations i
    WHERE i.token_hash=hash_value AND i.merchant_id="merchantId" FOR UPDATE;
  IF NOT FOUND OR link.revoked_at IS NOT NULL OR link.consumed_at IS NOT NULL
     OR link.expires_at<=clock_timestamp() THEN RETURN; END IF;
  IF accept_link THEN
    INSERT INTO public.memberships AS x(merchant_id,clerk_user_id,role)
      VALUES ("merchantId",actor,'STAFF')
      ON CONFLICT (merchant_id,clerk_user_id) DO UPDATE SET active=true
      WHERE x.role='STAFF' AND NOT x.active AND (x.revoked_at IS NULL OR x.revoked_at<link.created_at);
    IF NOT FOUND THEN
      result := CASE WHEN EXISTS (SELECT 1 FROM public.memberships x
        WHERE x.merchant_id="merchantId" AND x.clerk_user_id=actor AND x.active)
        THEN 'ALREADY_MEMBER' ELSE 'INVITE_INVALID' END;
      RETURN NEXT;
      RETURN;
    END IF;
    UPDATE public.invitations SET consumed_at=clock_timestamp() WHERE id=link.id;
  END IF;
  result := 'OK';
  RETURN NEXT;
END;
$$;

CREATE FUNCTION public.revoke_staff(shop uuid, target uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  PERFORM 1 FROM public.merchants m JOIN public.memberships x ON x.merchant_id=m.id
    WHERE m.id=shop AND m.status='ACTIVE' AND x.active AND x.role='OWNER'
      AND x.clerk_user_id=current_setting('dima.actor',true) FOR SHARE OF m,x;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.memberships SET active=false,revoked_at=clock_timestamp()
    WHERE merchant_id=shop AND id=target AND active AND role='STAFF';
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.block_card(shop uuid, target uuid, reason text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF reason IS NULL OR char_length(btrim(reason)) NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
  PERFORM 1 FROM public.merchants m JOIN public.memberships x ON x.merchant_id=m.id
    WHERE m.id=shop AND m.status='ACTIVE' AND x.active AND x.role='OWNER'
      AND x.clerk_user_id=current_setting('dima.actor',true) FOR SHARE OF m,x;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.cards SET status='BLOCKED',blocked_by=current_setting('dima.actor',true),
    blocked_at=clock_timestamp(),block_reason=reason,qr_version=qr_version+1
    WHERE merchant_id=shop AND id=target AND status='ACTIVE';
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.card_sessions SET revoked_at=clock_timestamp()
    WHERE merchant_id=shop AND card_id=target AND revoked_at IS NULL;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.team_members(uuid,uuid), public.use_invite(text,boolean),
  public.revoke_staff(uuid,uuid), public.block_card(uuid,uuid,text) FROM PUBLIC;
COMMIT;
