BEGIN;

CREATE POLICY member_program ON programs FOR SELECT USING (
  EXISTS (SELECT 1 FROM merchants m WHERE m.id = merchant_id)
);
CREATE POLICY owner_program ON programs FOR UPDATE USING (
  EXISTS (SELECT 1 FROM memberships x JOIN merchants m ON m.id=x.merchant_id
          WHERE x.merchant_id=programs.merchant_id AND x.role='OWNER'
            AND x.clerk_user_id=current_setting('dima.actor',true) AND x.active)
);
ALTER TABLE programs ADD CONSTRAINT program_fields CHECK (
  char_length(btrim(title)) BETWEEN 1 AND 60 AND
  char_length(btrim(reward_label)) BETWEEN 1 AND 80 AND
  color ~ '^#[a-fA-F0-9]{6}$'
);

CREATE FUNCTION protect_activated_program() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  IF OLD.status = 'ACTIVE' AND
    (NEW.status, NEW.activated_at, NEW.threshold, NEW.reward_label, NEW.merchant_id, NEW.id)
    IS DISTINCT FROM
    (OLD.status, OLD.activated_at, OLD.threshold, OLD.reward_label, OLD.merchant_id, OLD.id) THEN
    RAISE EXCEPTION 'PROGRAM_LOCKED' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER freeze_program BEFORE UPDATE ON programs
  FOR EACH ROW EXECUTE FUNCTION protect_activated_program();

CREATE TYPE "CardStatus" AS ENUM ('ACTIVE','BLOCKED');
CREATE TABLE cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  program_id uuid NOT NULL,
  status "CardStatus" NOT NULL DEFAULT 'ACTIVE',
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  qr_version integer NOT NULL DEFAULT 1 CHECK (qr_version > 0),
  recovery_hash text NOT NULL UNIQUE CHECK (recovery_hash ~ '^[0-9a-f]{64}$'),
  lookup_code text NOT NULL UNIQUE CHECK (lookup_code ~ '^[A-Z2-7]{16}$'),
  blocked_by text,
  blocked_at timestamptz(6),
  block_reason text,
  last_earn_at timestamptz(6),
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (merchant_id,id),
  FOREIGN KEY (merchant_id,program_id) REFERENCES programs(merchant_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX cards_merchant_id_created_at_idx ON cards(merchant_id,created_at);

CREATE TABLE card_sessions (
  session_hash text PRIMARY KEY CHECK (session_hash ~ '^[0-9a-f]{64}$'),
  merchant_id uuid NOT NULL,
  card_id uuid NOT NULL,
  expires_at timestamptz(6) NOT NULL,
  revoked_at timestamptz(6),
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (merchant_id,card_id) REFERENCES cards(merchant_id,id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX card_sessions_expires_at_idx ON card_sessions(expires_at);
CREATE INDEX card_sessions_merchant_id_card_id_idx ON card_sessions(merchant_id,card_id);

CREATE TABLE rate_limits (
  bucket_hash text NOT NULL,
  window_start timestamptz(6) NOT NULL,
  count integer NOT NULL CHECK (count > 0),
  expiration timestamptz(6) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (bucket_hash,window_start)
);
CREATE INDEX rate_limits_expiration_idx ON rate_limits(expiration);
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

-- Fonctions publiques à droits limités. Les tables privées ne sont jamais
-- accessibles directement au rôle web. Toutes les jointures portent le tenant.
CREATE FUNCTION public.join_offer(p_slug text)
RETURNS TABLE ("programId" uuid, "merchantName" text, title text, color text, "rewardLabel" text, threshold int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT p.id,m.name,p.title,p.color,p.reward_label,p.threshold
  FROM public.programs p JOIN public.merchants m ON p.merchant_id=m.id
  WHERE m.slug=p_slug AND m.status='ACTIVE' AND p.status='ACTIVE'
$$;

CREATE FUNCTION public.issue_card(p_slug text, p_recovery text, p_code text, p_session text)
RETURNS TABLE ("cardId" uuid, "programId" uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH issued AS (
    INSERT INTO public.cards(merchant_id,program_id,recovery_hash,lookup_code)
    SELECT m.id,p.id,p_recovery,p_code
    FROM public.merchants m JOIN public.programs p ON p.merchant_id=m.id
    WHERE m.slug=p_slug AND m.status='ACTIVE' AND p.status='ACTIVE'
    FOR SHARE OF m,p
    RETURNING id,merchant_id,program_id
  ), opened AS (
    INSERT INTO public.card_sessions(session_hash,merchant_id,card_id,expires_at)
    SELECT p_session,merchant_id,id,now()+interval '90 days' FROM issued
    RETURNING card_id
  )
  SELECT i.id,i.program_id FROM issued i JOIN opened s ON i.id=s.card_id
$$;

CREATE FUNCTION public.recover_card(p_recovery text, p_session text)
RETURNS TABLE ("cardId" uuid, "programId" uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH eligible AS (
    SELECT c.id,c.merchant_id,c.program_id
    FROM public.cards c JOIN public.merchants m ON m.id=c.merchant_id
    JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
    WHERE c.recovery_hash=p_recovery AND c.status='ACTIVE' AND m.status='ACTIVE' AND p.status='ACTIVE'
    FOR SHARE OF c,m,p
  ), opened AS (
    INSERT INTO public.card_sessions(session_hash,merchant_id,card_id,expires_at)
    SELECT p_session,merchant_id,id,now()+interval '90 days' FROM eligible
    RETURNING card_id
  )
  SELECT e.id,e.program_id FROM eligible e JOIN opened s ON e.id=s.card_id
$$;

CREATE FUNCTION public.read_web_card(p_id uuid, p_session text)
RETURNS TABLE ("cardId" uuid, "programId" uuid, "merchantId" uuid, "merchantName" text, title text,
  color text, "rewardLabel" text, threshold int, balance int, "qrVersion" int, "lookupCode" text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT c.id,p.id,m.id,m.name,p.title,p.color,p.reward_label,p.threshold,c.balance,c.qr_version,c.lookup_code
  FROM public.card_sessions s JOIN public.cards c ON (s.merchant_id,s.card_id)=(c.merchant_id,c.id)
  JOIN public.merchants m ON m.id=c.merchant_id
  JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
  WHERE s.session_hash=p_session AND s.card_id=p_id AND s.revoked_at IS NULL AND s.expires_at>now()
    AND c.status='ACTIVE' AND p.status='ACTIVE' AND m.status='ACTIVE'
$$;

CREATE FUNCTION public.count_attempt(p_bucket text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE
  start_at timestamptz := date_trunc('minute', now());
  total integer;
BEGIN
  DELETE FROM public.rate_limits WHERE ctid IN
    (SELECT ctid FROM public.rate_limits WHERE expiration <= now() LIMIT 50 FOR UPDATE SKIP LOCKED);
  INSERT INTO public.rate_limits(bucket_hash,window_start,count,expiration)
    VALUES(p_bucket,start_at,1,start_at+interval '1 minute')
    ON CONFLICT (bucket_hash,window_start) DO UPDATE SET count=rate_limits.count+1
    RETURNING count INTO total;
  RETURN total;
END;
$$;

REVOKE ALL ON FUNCTION public.join_offer(text), public.issue_card(text,text,text,text),
  public.recover_card(text,text), public.read_web_card(uuid,text), public.count_attempt(text) FROM PUBLIC;
COMMIT;
