-- Exécuter avec le propriétaire des tables après les migrations et grants.sql.
BEGIN READ ONLY;
SET LOCAL row_security = off;
SET LOCAL statement_timeout = '60s';

SELECT current_database(), current_user;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('20261222000100_personnalisation'),
      ('20261223000100_wallet_immediate'),
      ('20261223000200_demo')
    ) AS expected(name)
    WHERE NOT EXISTS (
      SELECT 1 FROM public._prisma_migrations
      WHERE migration_name = expected.name AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    )
  ) THEN
    RAISE EXCEPTION 'Migration des lots 03, 03.1 ou 04 manquante';
  END IF;

  IF NOT (
    has_function_privilege('dima_app','public.wallet_claim(uuid)','EXECUTE')
    AND has_function_privilege('dima_app','public.claim_design(uuid)','EXECUTE')
    AND has_function_privilege('dima_app','public.demo_command(text,text,text,jsonb,jsonb)','EXECUTE')
    AND has_function_privilege('dima_app','public.demo_finish(uuid,uuid,integer,boolean)','EXECUTE')
    AND has_function_privilege('dima_app','public.demo_clean()','EXECUTE')
  ) THEN
    RAISE EXCEPTION 'Permissions applicatives incomplètes';
  END IF;

  IF EXISTS (
    SELECT 1 FROM (VALUES ('public.demo_sessions'), ('public.demo_actions'), ('public.demo_counters')) AS tables(name)
    WHERE has_table_privilege('dima_app', name, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
  ) THEN
    RAISE EXCEPTION 'Accès direct aux tables de démonstration';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.cards c
    LEFT JOIN public.operations o ON o.card_id=c.id AND o.merchant_id=c.merchant_id
    GROUP BY c.id, c.balance, c.version
    HAVING c.balance <> coalesce(sum(o.delta),0) OR c.version <> count(o.id)
  ) THEN
    RAISE EXCEPTION 'Écart entre les cartes et le journal';
  END IF;
END $$;
SELECT 'Lot 04 validé' AS verification;
COMMIT;
