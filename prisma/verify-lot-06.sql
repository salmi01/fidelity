BEGIN READ ONLY;
SET LOCAL statement_timeout='60s';
DO $$
DECLARE fn text;
BEGIN
 IF NOT EXISTS (SELECT FROM public._prisma_migrations WHERE migration_name='20261225000100_enriched_cards'
   AND finished_at IS NOT NULL AND rolled_back_at IS NULL) THEN
   RAISE EXCEPTION 'Migration des cartes enrichies manquante';
 END IF;
 FOREACH fn IN ARRAY ARRAY['public.save_shop_profile(uuid,jsonb,jsonb,integer)','public.card_name(uuid,text,text)',
   'public.enriched_offer(text)','public.enriched_web(uuid,text)','public.enriched_design(uuid)','public.enriched_jobs(uuid)'] LOOP
   IF NOT has_function_privilege('dima_app',fn,'EXECUTE') OR has_function_privilege('dima_operator',fn,'EXECUTE')
     OR has_function_privilege('dima_platform',fn,'EXECUTE') THEN
     RAISE EXCEPTION 'Droits inattendus pour %',fn;
   END IF;
 END LOOP;
 IF has_column_privilege('dima_app','cards','first_name','UPDATE') OR
    has_column_privilege('dima_app','merchants','card_profile','UPDATE') THEN
   RAISE EXCEPTION 'Mutation directe inattendue';
 END IF;
END $$;
COMMIT;
