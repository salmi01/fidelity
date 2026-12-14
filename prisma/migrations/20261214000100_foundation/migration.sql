BEGIN;

CREATE TYPE "MerchantRole" AS ENUM ('OWNER', 'STAFF');
CREATE TYPE "MerchantStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'ACTIVE');

CREATE TABLE pilot_access (
  clerk_user_id text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE merchants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL CHECK (char_length(slug) BETWEEN 3 AND 64 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  timezone text NOT NULL,
  status "MerchantStatus" NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX merchants_slug_key ON merchants(slug);

CREATE TABLE memberships (
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  clerk_user_id text NOT NULL,
  role "MerchantRole" NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (merchant_id, clerk_user_id)
);
CREATE INDEX memberships_clerk_user_id_active_idx ON memberships(clerk_user_id, active);

CREATE TABLE programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  title text,
  color text,
  reward_label text,
  threshold integer CHECK (threshold BETWEEN 2 AND 100),
  status "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
  activated_at timestamptz(6),
  created_at timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((status = 'DRAFT' AND activated_at IS NULL) OR
         (status = 'ACTIVE' AND activated_at IS NOT NULL AND title IS NOT NULL AND
          color IS NOT NULL AND reward_label IS NOT NULL AND threshold IS NOT NULL))
);
CREATE UNIQUE INDEX programs_merchant_id_key ON programs(merchant_id);
CREATE UNIQUE INDEX programs_merchant_id_id_key ON programs(merchant_id, id);

-- Sans identité locale à la transaction, le rôle applicatif ne voit aucune ligne.
ALTER TABLE pilot_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_pilot ON pilot_access FOR SELECT
  USING (clerk_user_id = current_setting('dima.actor', true));
CREATE POLICY own_memberships ON memberships FOR SELECT
  USING (active AND clerk_user_id = current_setting('dima.actor', true));
CREATE POLICY member_merchants ON merchants FOR SELECT
  USING (status = 'ACTIVE' AND EXISTS (
    SELECT 1 FROM memberships m WHERE m.merchant_id = merchants.id
      AND m.active AND m.clerk_user_id = current_setting('dima.actor', true)
  ));

-- Seul point d'écriture du rôle applicatif. Le propriétaire de la fonction
-- possède les tables. Aucun objet du search_path de l'appelant n'est utilisé.
CREATE FUNCTION public.open_merchant(p_name text, p_slug text, p_timezone text)
RETURNS TABLE (result text, merchant_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  actor text := current_setting('dima.actor', true);
  new_id uuid;
BEGIN
  PERFORM 1 FROM public.pilot_access WHERE clerk_user_id = actor AND enabled FOR SHARE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'PILOT_REQUIRED'::text, NULL::uuid;
    RETURN;
  END IF;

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
REVOKE ALL ON FUNCTION public.open_merchant(text, text, text) FROM PUBLIC;
COMMIT;
