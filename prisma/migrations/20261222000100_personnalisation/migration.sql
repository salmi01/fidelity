BEGIN;

CREATE TABLE program_logos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  png bytea NOT NULL CHECK(octet_length(png) BETWEEN 1 AND 524288),
  published boolean NOT NULL DEFAULT false,
  retired_at timestamptz(6),
  UNIQUE(merchant_id,id)
);
CREATE INDEX program_logos_retired_at_idx ON program_logos(retired_at);
ALTER TABLE program_logos ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs
  ADD COLUMN revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
  ADD COLUMN sector text CHECK(sector IN ('cafe','snack','restaurant','barber','beauty','wash','bakery','clothing','perfume','general')),
  ADD COLUMN icon text CHECK(icon IN ('cup','burger','utensils','scissors','flower','car','croissant','hanger','bottle','gift')),
  ADD COLUMN logo_id uuid,
  ADD FOREIGN KEY(merchant_id,logo_id) REFERENCES program_logos(merchant_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE FUNCTION public.can_design(shop uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT public.actor_allowed() AND EXISTS (
    SELECT FROM public.memberships x WHERE x.merchant_id=shop AND x.role='OWNER'
    AND x.active AND x.clerk_user_id=current_setting('dima.actor',true)
  ) AND public.shop_writable(shop)
$$;
ALTER POLICY owner_program ON programs USING (public.can_design(merchant_id))
  WITH CHECK(public.can_design(merchant_id));
CREATE POLICY insert_logo ON program_logos FOR INSERT WITH CHECK(public.can_design(merchant_id));

-- Le nom reste celui du commerce. Le verrou précède celui de l'abonnement
-- et l'échec de la comparaison de révision annule aussi le renommage.
CREATE FUNCTION public.design_access(shop uuid,new_name text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF new_name IS NOT NULL THEN
    PERFORM 1 FROM public.merchants WHERE id=shop FOR NO KEY UPDATE;
  END IF;
  IF NOT public.can_design(shop) THEN RETURN false; END IF;
  IF new_name IS NOT NULL THEN
    UPDATE public.merchants SET name=new_name WHERE id=shop AND name<>new_name;
  END IF;
  RETURN true;
END $$;

-- Même URL immuable après publication. Les brouillons restent privés.
CREATE FUNCTION public.program_logo(target uuid) RETURNS bytea
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT l.png FROM public.program_logos l WHERE l.id=target AND (
    l.published OR (public.can_design(l.merchant_id) AND EXISTS(
      SELECT FROM public.programs p WHERE (p.merchant_id,p.logo_id)=(l.merchant_id,l.id)
    )))
$$;
CREATE FUNCTION public.join_design(slug text)
RETURNS TABLE ("programId" uuid,"merchantName" text,title text,color text,"rewardLabel" text,
  threshold int,icon text,"logoId" uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT o.*,p.icon,p.logo_id FROM public.join_offer(slug) o JOIN public.programs p ON p.id=o."programId"
$$;
CREATE FUNCTION public.web_design(target uuid,session_digest text)
RETURNS TABLE ("cardId" uuid,"programId" uuid,"merchantId" uuid,"merchantName" text,title text,
  color text,"rewardLabel" text,threshold int,balance int,"qrVersion" int,"lookupCode" text,
  icon text,"logoId" uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT c.*,p.icon,p.logo_id FROM public.read_web_card(target,session_digest) c
    JOIN public.programs p ON (p.merchant_id,p.id)=(c."merchantId",c."programId")
$$;

-- Une ligne par programme actif, indépendante des versions individuelles.
CREATE TABLE wallet_designs (
  merchant_id uuid NOT NULL, program_id uuid PRIMARY KEY,
  UNIQUE(merchant_id,program_id),
  target_revision integer NOT NULL, synced_revision integer,
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
  due_at timestamptz(6) NOT NULL DEFAULT now(),
  lease_until timestamptz(6), lease_token uuid,
  last_error_code text CHECK(last_error_code IN ('AUTH','NETWORK','REMOTE','CONFIG','INVALID')),
  FOREIGN KEY(merchant_id,program_id) REFERENCES programs(merchant_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CHECK((lease_token IS NULL)=(lease_until IS NULL)),
  CHECK(synced_revision<=target_revision)
);
CREATE INDEX wallet_designs_due_at_idx ON wallet_designs(due_at);
ALTER TABLE wallet_designs ENABLE ROW LEVEL SECURITY;
INSERT INTO wallet_designs(merchant_id,program_id,target_revision)
  SELECT merchant_id,id,revision FROM programs WHERE status='ACTIVE';

-- L'ancien objet portait le titre dans textModulesData. Le nouveau utilise
-- uniquement la classe pour ce titre. Ne réveiller que les surcharges obsolètes.
ALTER TABLE wallet_passes ADD COLUMN legacy_title text;
UPDATE wallet_passes w SET legacy_title=p.title FROM programs p
  WHERE p.merchant_id=w.merchant_id AND w.provider='GOOGLE' AND w.state<>'INACTIVE';
CREATE FUNCTION public.clear_legacy_title() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  NEW.legacy_title:=NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER clear_legacy_title BEFORE UPDATE OF synced_version ON wallet_passes
  FOR EACH ROW EXECUTE FUNCTION public.clear_legacy_title();

CREATE FUNCTION public.bump_design_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  NEW.revision:=OLD.revision+1;
  RETURN NEW;
END $$;
CREATE TRIGGER bump_design_revision BEFORE UPDATE ON programs
  FOR EACH ROW EXECUTE FUNCTION public.bump_design_revision();

CREATE FUNCTION public.queue_design() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF OLD.logo_id IS DISTINCT FROM NEW.logo_id THEN
    DELETE FROM public.program_logos WHERE id=OLD.logo_id AND NOT published;
    UPDATE public.program_logos SET retired_at=now() WHERE id=OLD.logo_id;
  END IF;
  IF NEW.status='ACTIVE' THEN
    UPDATE public.program_logos SET published=true,retired_at=NULL
      WHERE id=NEW.logo_id AND merchant_id=NEW.merchant_id AND (NOT published OR retired_at IS NOT NULL);
    INSERT INTO public.wallet_designs(merchant_id,program_id,target_revision)
      VALUES(NEW.merchant_id,NEW.id,NEW.revision)
      ON CONFLICT(program_id) DO UPDATE SET target_revision=excluded.target_revision,
        attempts=0,last_error_code=NULL,due_at=now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER queue_design AFTER UPDATE ON programs FOR EACH ROW EXECUTE FUNCTION public.queue_design();

CREATE FUNCTION public.clean_logos() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE removed integer;
BEGIN
  DELETE FROM public.program_logos WHERE id IN (
    SELECT l.id FROM public.program_logos l
    WHERE l.retired_at<now()-interval '7 days'
      AND NOT EXISTS(SELECT FROM public.programs p WHERE p.logo_id=l.id)
      AND NOT EXISTS(SELECT FROM public.wallet_designs d WHERE d.merchant_id=l.merchant_id
        AND d.synced_revision IS DISTINCT FROM d.target_revision AND EXISTS(
          SELECT FROM public.wallet_passes w WHERE w.merchant_id=l.merchant_id AND w.state<>'INACTIVE'))
    ORDER BY l.retired_at LIMIT 20 FOR UPDATE OF l SKIP LOCKED
  );
  GET DIAGNOSTICS removed=ROW_COUNT;
  RETURN removed;
END $$;

-- Première émission à la demande. En tâche de fond, ne pas créer de classe
-- pour un programme sans objet actif. Un seul bail par programme.
CREATE FUNCTION public.claim_design(target uuid)
RETURNS TABLE ("programId" uuid,"merchantName" text,title text,color text,"logoId" uuid,
  revision integer,"leaseToken" uuid,issuer text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH candidate AS (
    SELECT d.program_id,split_part(w.external_id,'.',1) AS issuer
    FROM public.wallet_designs d
    JOIN LATERAL (
      SELECT wp.external_id FROM public.wallet_passes wp JOIN public.cards c
        ON (c.merchant_id,c.id)=(wp.merchant_id,wp.card_id)
      WHERE wp.merchant_id=d.merchant_id AND c.program_id=d.program_id AND wp.provider='GOOGLE'
        AND (wp.state='ACTIVE' OR (target IS NOT NULL AND wp.state='PENDING'))
      LIMIT 1
    ) w ON true
    WHERE (target IS NULL OR d.program_id=target)
      AND d.synced_revision IS DISTINCT FROM d.target_revision
      AND d.attempts<5 AND d.due_at<=now() AND (d.lease_until IS NULL OR d.lease_until<=now())
    ORDER BY d.due_at,d.program_id LIMIT 1 FOR UPDATE OF d SKIP LOCKED
  ), claimed AS (
    UPDATE public.wallet_designs d SET lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds'
      FROM candidate k WHERE d.program_id=k.program_id RETURNING d.*,k.issuer
  )
  SELECT p.id,m.name,p.title,p.color,p.logo_id,p.revision,d.lease_token,d.issuer
    FROM claimed d JOIN public.programs p ON (p.merchant_id,p.id)=(d.merchant_id,d.program_id)
    JOIN public.merchants m ON m.id=p.merchant_id
$$;

CREATE FUNCTION public.finish_design(target uuid,lease uuid,sent integer,failure text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE job public.wallet_designs%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.wallet_designs d WHERE d.program_id=target
    AND d.lease_token=lease AND d.lease_until>clock_timestamp() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'STALE'; END IF;
  UPDATE public.wallet_designs SET lease_token=NULL,lease_until=NULL WHERE program_id=target;
  IF job.target_revision<>sent THEN RETURN 'QUEUED'; END IF;
  IF failure IS NOT NULL THEN
    UPDATE public.wallet_designs SET last_error_code=failure,attempts=attempts+1,
      due_at=clock_timestamp()+5*(1<<attempts)*interval '1 minute' WHERE program_id=target;
    RETURN CASE WHEN job.attempts=4 THEN 'FAILED' ELSE 'RETRY' END;
  END IF;
  UPDATE public.wallet_designs SET synced_revision=sent,attempts=0,last_error_code=NULL WHERE program_id=target;
  UPDATE public.wallet_jobs j SET due_at=now()
    FROM public.wallet_passes w JOIN public.programs p ON p.merchant_id=w.merchant_id
    WHERE p.id=target AND w.legacy_title<>p.title AND w.state='ACTIVE'
      AND (j.merchant_id,j.card_id,j.provider)=(w.merchant_id,w.card_id,w.provider)
      AND NOT j.deactivate AND j.attempts=0;
  RETURN 'DONE';
END $$;

CREATE FUNCTION public.design_state(target uuid) RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT CASE
    WHEN NOT EXISTS(SELECT FROM public.wallet_passes w WHERE w.merchant_id=target AND w.state<>'INACTIVE') THEN 'UNISSUED'
    WHEN d.attempts>=5 THEN 'FAILED'
    WHEN d.attempts>0 THEN 'RETRY'
    WHEN d.synced_revision IS DISTINCT FROM d.target_revision THEN 'PENDING'
    ELSE coalesce((
      SELECT CASE WHEN max(j.attempts)>=5 THEN 'FAILED' WHEN max(j.attempts)>0 THEN 'RETRY' ELSE 'PENDING' END
      FROM public.wallet_passes w JOIN public.wallet_jobs j USING(merchant_id,card_id,provider)
      WHERE w.merchant_id=target AND w.legacy_title<>p.title AND NOT j.deactivate HAVING count(*)>0
    ),'SYNCED') END
  FROM public.programs p LEFT JOIN public.wallet_designs d ON p.id=d.program_id
  WHERE p.merchant_id=target AND public.actor_allowed() AND EXISTS(
    SELECT FROM public.memberships x WHERE x.merchant_id=target AND x.active
      AND x.clerk_user_id=current_setting('dima.actor',true))
$$;

CREATE FUNCTION public.wallet_claim_branded(target uuid)
RETURNS TABLE ("merchantId" uuid,"cardId" uuid,"programId" uuid,"merchantName" text,
  title text,color text,"rewardLabel" text,threshold integer,balance integer,version integer,
  "qrVersion" integer,"externalId" text,"leaseToken" uuid,deactivate boolean,pending boolean,
  "lookupCode" text,"classReady" boolean)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT job.*, d.synced_revision IS NOT NULL
    FROM public.wallet_claim_display(target) job
    LEFT JOIN public.wallet_designs d ON d.program_id=job."programId"
$$;

CREATE VIEW public.design_failures AS SELECT merchant_id,program_id,attempts,last_error_code
  FROM public.wallet_designs WHERE attempts=5;
CREATE FUNCTION public.retry_design(shop uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  UPDATE public.wallet_designs SET attempts=0,last_error_code=NULL,due_at=now()
    WHERE merchant_id=shop AND attempts=5 AND lease_token IS NULL;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.can_design(uuid),public.design_access(uuid,text),public.program_logo(uuid),
  public.join_design(text),public.web_design(uuid,text),public.bump_design_revision(),public.queue_design(),
  public.clean_logos(),public.clear_legacy_title(),public.claim_design(uuid),public.finish_design(uuid,uuid,integer,text),
  public.wallet_claim_branded(uuid),public.design_state(uuid),public.retry_design(uuid) FROM PUBLIC;
COMMIT;
