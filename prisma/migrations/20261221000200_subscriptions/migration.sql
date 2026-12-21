BEGIN;
CREATE TABLE subscriptions (
 merchant_id uuid PRIMARY KEY REFERENCES merchants(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 plan text NOT NULL DEFAULT 'Pilote' CHECK(plan IN ('Pilote','Standard','Premium')),
 price integer NOT NULL DEFAULT 0 CHECK(price>=0),
 starts date NOT NULL DEFAULT ((now() AT TIME ZONE 'Africa/Casablanca')::date),
 ends date, trial boolean NOT NULL DEFAULT false,
 suspended boolean NOT NULL DEFAULT false, suspension_reason text,
 revision integer NOT NULL DEFAULT 0, rights_revision integer NOT NULL DEFAULT 0,
 CHECK (ends>=starts OR (ends IS NULL AND plan='Pilote' AND price=0 AND NOT trial)),
 CHECK (ends IS NOT NULL OR (plan='Pilote' AND price=0 AND NOT trial))
);
CREATE INDEX subscriptions_ends_idx ON subscriptions(ends);
CREATE FUNCTION public.init_subscription() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 BEGIN
 INSERT INTO public.subscriptions(merchant_id,starts) VALUES(NEW.id,(NEW.created_at AT TIME ZONE 'Africa/Casablanca')::date);
 RETURN NEW;
 END $$;
REVOKE ALL ON FUNCTION public.init_subscription() FROM PUBLIC;
CREATE TRIGGER init_subscription AFTER INSERT ON merchants FOR EACH ROW EXECUTE FUNCTION public.init_subscription();
INSERT INTO subscriptions(merchant_id,starts) SELECT id,(created_at AT TIME ZONE 'Africa/Casablanca')::date FROM merchants;
CREATE TABLE payments (
 id uuid PRIMARY KEY, merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 amount integer NOT NULL, paid_on date NOT NULL, method text NOT NULL CHECK(method IN ('Espèces','Virement')),
 covered_from date NOT NULL, covered_to date NOT NULL, plan text NOT NULL, price integer NOT NULL,
 reference text, note text, request_hash text NOT NULL, previous jsonb NOT NULL, revision integer NOT NULL,
 reverses uuid UNIQUE REFERENCES payments(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(covered_to>=covered_from AND ((amount>0 AND reverses IS NULL) OR (amount<0 AND reverses IS NOT NULL)))
);
CREATE INDEX payments_merchant_id_paid_on_idx ON payments(merchant_id,paid_on DESC);
CREATE INDEX payments_paid_on_idx ON payments(paid_on DESC);
CREATE OR REPLACE FUNCTION public.shop_writable(shop uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT FROM public.merchants m JOIN public.subscriptions s ON s.merchant_id=m.id
 WHERE m.id=shop AND m.status='ACTIVE' AND NOT s.suspended
 AND (clock_timestamp() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN s.starts AND coalesce(s.ends,'infinity'::date)
 FOR SHARE OF m,s)
$$;
COMMIT;
