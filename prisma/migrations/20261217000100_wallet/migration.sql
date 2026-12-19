BEGIN;
CREATE TABLE wallet_passes (
  merchant_id uuid NOT NULL, card_id uuid NOT NULL, provider text NOT NULL CHECK (provider='GOOGLE'),
  external_id text NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING','ACTIVE','INACTIVE')),
  synced_version integer CHECK (synced_version>=0),
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (merchant_id,card_id,provider), UNIQUE (card_id,provider),
  FOREIGN KEY (merchant_id,card_id) REFERENCES cards(merchant_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE TABLE wallet_jobs (
  merchant_id uuid NOT NULL, card_id uuid NOT NULL, provider text NOT NULL,
  target_version integer NOT NULL CHECK (target_version>=0),
  deactivate boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  due_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  lease_until timestamptz(6), lease_token uuid,
  last_error_code text CHECK (last_error_code IN ('AUTH','NETWORK','REMOTE','CONFIG','INVALID')),
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (merchant_id,card_id,provider),
  FOREIGN KEY (merchant_id,card_id,provider) REFERENCES wallet_passes(merchant_id,card_id,provider)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CHECK ((lease_token IS NULL)=(lease_until IS NULL))
);
CREATE INDEX wallet_jobs_due_at_idx ON wallet_jobs(due_at);
ALTER TABLE wallet_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_jobs ENABLE ROW LEVEL SECURITY;

-- Même verrou de carte que la caisse. Aucun appel externe sous verrou.
CREATE FUNCTION public.wallet_prepare(target uuid, session_digest text, issuer text)
RETURNS TABLE ("externalId" text, state text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE shop uuid; v integer; object_id text;
BEGIN
  IF issuer !~ '^[0-9]{1,30}$' THEN RETURN; END IF;
  SELECT c.merchant_id,c.version INTO shop,v FROM public.cards c
    JOIN public.card_sessions s ON (s.merchant_id,s.card_id)=(c.merchant_id,c.id)
    JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
    JOIN public.merchants m ON m.id=c.merchant_id
    WHERE c.id=target AND c.status='ACTIVE' AND p.status='ACTIVE' AND m.status='ACTIVE'
      AND s.session_hash=session_digest AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
    FOR UPDATE OF c;
  IF NOT FOUND THEN RETURN; END IF;
  object_id := issuer || '.dima_card_' || target;
  INSERT INTO public.wallet_passes(merchant_id,card_id,provider,external_id)
    VALUES (shop,target,'GOOGLE',object_id) ON CONFLICT (merchant_id,card_id,provider) DO NOTHING;
  IF FOUND THEN
    INSERT INTO public.wallet_jobs(merchant_id,card_id,provider,target_version) VALUES (shop,target,'GOOGLE',v);
  END IF;
  RETURN QUERY SELECT w.external_id,w.state FROM public.wallet_passes w
    WHERE w.merchant_id=shop AND w.card_id=target AND w.provider='GOOGLE';
END;
$$;

CREATE FUNCTION public.wallet_enqueue() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  INSERT INTO public.wallet_jobs AS j(merchant_id,card_id,provider,target_version,deactivate)
    SELECT w.merchant_id,w.card_id,w.provider,NEW.version,NEW.status='BLOCKED'
      FROM public.wallet_passes w WHERE w.merchant_id=NEW.merchant_id AND w.card_id=NEW.id
    ON CONFLICT (merchant_id,card_id,provider) DO UPDATE SET
      target_version=greatest(j.target_version,excluded.target_version),
      deactivate=j.deactivate OR excluded.deactivate,
      attempts=CASE WHEN excluded.deactivate THEN 0 ELSE j.attempts END,
      due_at=CASE WHEN excluded.deactivate OR j.attempts=0 THEN now() ELSE j.due_at END;
  RETURN NEW;
END;
$$;
CREATE TRIGGER queue_wallet AFTER UPDATE OF version,status ON cards
  FOR EACH ROW WHEN (OLD.version<>NEW.version OR OLD.status<>NEW.status)
  EXECUTE FUNCTION public.wallet_enqueue();

-- Un seul bail par objet, y compris pour une émission interactive. Les échéances
-- de réconciliation à solde inchangé sont moins urgentes que les nouvelles versions.
CREATE FUNCTION public.wallet_claim(target uuid)
RETURNS TABLE ("merchantId" uuid,"cardId" uuid,"programId" uuid,"merchantName" text,
  title text,color text,"rewardLabel" text,threshold integer,balance integer,version integer,
  "qrVersion" integer,"externalId" text,"leaseToken" uuid,deactivate boolean,pending boolean)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH candidate AS (
    SELECT j.card_id FROM public.wallet_jobs j
      JOIN public.wallet_passes w USING (merchant_id,card_id,provider)
    WHERE j.provider='GOOGLE' AND j.due_at<=now() AND j.attempts<5
      AND (j.lease_until IS NULL OR j.lease_until<=now())
      AND (target IS NULL OR (j.card_id=target AND w.state='PENDING' AND NOT j.deactivate))
    ORDER BY j.deactivate DESC,(w.synced_version IS DISTINCT FROM j.target_version) DESC,j.due_at,j.card_id
    LIMIT CASE WHEN target IS NULL THEN 4 ELSE 1 END FOR UPDATE OF j SKIP LOCKED
  ), claimed AS (
    UPDATE public.wallet_jobs j SET lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds'
    FROM candidate k WHERE j.card_id=k.card_id AND j.provider='GOOGLE'
    RETURNING j.*
  )
  SELECT c.merchant_id,c.id,c.program_id,m.name,p.title,p.color,p.reward_label,p.threshold,c.balance,c.version,
    c.qr_version,w.external_id,j.lease_token,j.deactivate,w.state='PENDING'
    FROM claimed j JOIN public.wallet_passes w USING (merchant_id,card_id,provider)
    JOIN public.cards c ON (c.merchant_id,c.id)=(j.merchant_id,j.card_id)
    JOIN public.merchants m ON m.id=c.merchant_id
    JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
$$;

CREATE FUNCTION public.wallet_finish(target uuid, lease uuid, sent integer, removing boolean, failure text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE job public.wallet_jobs%ROWTYPE;
BEGIN
  SELECT * INTO job FROM public.wallet_jobs j WHERE j.card_id=target AND j.provider='GOOGLE'
    AND j.lease_token=lease AND j.lease_until>clock_timestamp() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'STALE'; END IF;
  IF job.deactivate<>removing THEN
    UPDATE public.wallet_jobs SET lease_token=NULL,lease_until=NULL,due_at=now()
      WHERE card_id=target AND provider='GOOGLE';
    RETURN 'QUEUED';
  END IF;
  IF failure IS NOT NULL THEN
    UPDATE public.wallet_jobs SET attempts=attempts+1,last_error_code=failure,
      due_at=clock_timestamp()+least(60,5*(1<<attempts))*interval '1 minute',
      lease_token=NULL,lease_until=NULL WHERE card_id=target AND provider='GOOGLE';
    RETURN CASE WHEN job.attempts=4 THEN 'FAILED' ELSE 'RETRY' END;
  END IF;
  UPDATE public.wallet_passes SET state=CASE WHEN removing THEN 'INACTIVE' ELSE 'ACTIVE' END,
    synced_version=greatest(synced_version,sent)
    WHERE merchant_id=job.merchant_id AND card_id=target AND provider='GOOGLE';
  IF removing THEN
    DELETE FROM public.wallet_jobs WHERE card_id=target AND provider='GOOGLE';
  ELSE
    UPDATE public.wallet_jobs SET lease_token=NULL,lease_until=NULL,attempts=0,last_error_code=NULL,
      due_at=CASE WHEN target_version>sent THEN now() ELSE now()+interval '24 hours' END
      WHERE card_id=target AND provider='GOOGLE';
  END IF;
  RETURN CASE WHEN job.target_version>sent THEN 'QUEUED' ELSE 'DONE' END;
END;
$$;

CREATE VIEW public.wallet_failures AS SELECT merchant_id,card_id,attempts,last_error_code,deactivate
  FROM public.wallet_jobs WHERE attempts=5;
CREATE FUNCTION public.wallet_retry(shop uuid,target uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  UPDATE public.wallet_jobs SET attempts=0,last_error_code=NULL,due_at=now()
    WHERE merchant_id=shop AND card_id=target AND provider='GOOGLE' AND attempts=5 AND lease_token IS NULL;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.wallet_prepare(uuid,text,text), public.wallet_enqueue(),
  public.wallet_claim(uuid), public.wallet_finish(uuid,uuid,integer,boolean,text),
  public.wallet_retry(uuid,uuid) FROM PUBLIC;
COMMIT;
