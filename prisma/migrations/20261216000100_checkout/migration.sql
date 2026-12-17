BEGIN;
CREATE TYPE "OperationKind" AS ENUM ('EARN','REDEEM','REVERSE');
CREATE TABLE operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  card_id uuid NOT NULL,
  actor_clerk_id text NOT NULL,
  key uuid NOT NULL,
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  kind "OperationKind" NOT NULL,
  delta integer NOT NULL CHECK (delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  version_after integer NOT NULL CHECK (version_after > 0),
  reverses_id uuid UNIQUE,
  reason text,
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (merchant_id,card_id,id),
  UNIQUE (merchant_id,key),
  UNIQUE (card_id,version_after),
  FOREIGN KEY (merchant_id,card_id) REFERENCES cards(merchant_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (merchant_id,actor_clerk_id) REFERENCES memberships(merchant_id,clerk_user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (merchant_id,card_id,reverses_id) REFERENCES operations(merchant_id,card_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CHECK (CASE WHEN kind='REVERSE' THEN reverses_id IS NOT NULL AND reason IS NOT NULL
          AND char_length(btrim(reason)) BETWEEN 1 AND 200
         ELSE reverses_id IS NULL AND reason IS NULL END)
);
CREATE INDEX operations_merchant_id_created_at_idx ON operations(merchant_id,created_at DESC);
CREATE INDEX operations_card_id_created_at_idx ON operations(card_id,created_at DESC);
ALTER TABLE operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_operations ON operations FOR SELECT USING (
  EXISTS (SELECT 1 FROM merchants m WHERE m.id=operations.merchant_id)
);
CREATE POLICY write_operations ON operations FOR INSERT WITH CHECK (
  actor_clerk_id=current_setting('dima.actor',true) AND
  EXISTS (SELECT 1 FROM merchants m JOIN memberships x ON x.merchant_id=m.id
    WHERE m.id=operations.merchant_id AND x.clerk_user_id=actor_clerk_id
      AND (operations.kind <> 'REVERSE' OR x.role='OWNER'))
);

-- Prendre les verrous partagés de droits avant celui de la carte. Ne jamais exposer le secret de récupération.
CREATE FUNCTION public.checkout_card(shop uuid, target uuid, code text)
RETURNS TABLE ("cardId" uuid, "qrVersion" integer, suffix text, balance integer, version integer,
  threshold integer, "rewardLabel" text, recent boolean, owner boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE is_owner boolean;
BEGIN
  SELECT x.role='OWNER' INTO is_owner
  FROM public.merchants m JOIN public.memberships x ON x.merchant_id=m.id
  JOIN public.programs p ON p.merchant_id=m.id
  WHERE m.id=shop AND m.status='ACTIVE' AND x.active AND p.status='ACTIVE'
    AND x.clerk_user_id=current_setting('dima.actor',true)
  FOR SHARE OF m,x,p;
  IF NOT FOUND OR num_nonnulls(target,code)<>1 THEN RETURN; END IF;
  RETURN QUERY SELECT c.id,c.qr_version,right(c.lookup_code,4),c.balance,c.version,
    p.threshold,p.reward_label,coalesce(c.last_earn_at > clock_timestamp()-interval '2 minutes',false),is_owner
    FROM public.cards c JOIN public.programs p ON p.merchant_id=c.merchant_id AND p.id=c.program_id
    WHERE c.merchant_id=shop AND c.status='ACTIVE' AND (c.id=target OR c.lookup_code=code)
    FOR UPDATE OF c;
END;
$$;
REVOKE ALL ON FUNCTION public.checkout_card(uuid,uuid,text) FROM PUBLIC;

-- L'application ne peut pas modifier cards. L'insertion dans le journal est l'unique chemin d'écriture.
CREATE FUNCTION public.project_operation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE current_card record; expected integer;
BEGIN
  SELECT * INTO current_card FROM public.checkout_card(NEW.merchant_id,NEW.card_id,NULL);
  IF NOT FOUND OR NEW.actor_clerk_id IS DISTINCT FROM current_setting('dima.actor',true) THEN
    RAISE EXCEPTION 'Invalid actor or card';
  END IF;
  CASE NEW.kind
    WHEN 'EARN' THEN expected := 1;
    WHEN 'REDEEM' THEN expected := -current_card.threshold;
    WHEN 'REVERSE' THEN
      SELECT -o.delta INTO expected FROM public.operations o WHERE current_card.owner
        AND o.merchant_id=NEW.merchant_id AND o.card_id=NEW.card_id AND o.id=NEW.reverses_id AND o.kind<>'REVERSE';
  END CASE;
  IF NEW.delta IS DISTINCT FROM expected OR NEW.balance_after<>current_card.balance+NEW.delta
     OR NEW.version_after<>current_card.version+1 THEN
    RAISE EXCEPTION 'Invalid projection';
  END IF;
  UPDATE public.cards SET balance=NEW.balance_after, version=NEW.version_after,
    last_earn_at=CASE WHEN NEW.kind='EARN' THEN clock_timestamp() ELSE last_earn_at END
    WHERE merchant_id=NEW.merchant_id AND id=NEW.card_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.project_operation() FROM PUBLIC;
CREATE TRIGGER project_operation AFTER INSERT ON operations FOR EACH ROW EXECUTE FUNCTION public.project_operation();
COMMIT;
