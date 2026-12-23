-- À lancer avec le propriétaire, après les contrôles du lot 04.
BEGIN READ ONLY;
SET LOCAL statement_timeout='60s';
DO $$
DECLARE fn text;
BEGIN
 IF NOT EXISTS (SELECT FROM public._prisma_migrations WHERE migration_name='20261223000300_apple'
   AND finished_at IS NOT NULL AND rolled_back_at IS NULL) THEN
   RAISE EXCEPTION 'Migration Apple manquante';
 END IF;
 IF has_schema_privilege('dima_app','apple','USAGE') OR has_schema_privilege('dima_platform','apple','USAGE')
    OR has_schema_privilege('dima_operator','apple','USAGE') THEN
   RAISE EXCEPTION 'Schéma privé accessible';
 END IF;
 FOREACH fn IN ARRAY ARRAY['public.apple_issue(text,uuid,text,boolean)','public.apple_read(text,uuid)',
   'public.apple_register(text,uuid,text,text)','public.apple_list(text,text,bigint)',
   'public.apple_claim(text,uuid)','public.apple_finish(uuid,text)'] LOOP
   IF NOT has_function_privilege('dima_app',fn,'EXECUTE')
     OR has_function_privilege('dima_platform',fn,'EXECUTE')
     OR has_function_privilege('dima_operator',fn,'EXECUTE') THEN
     RAISE EXCEPTION 'Droits inattendus pour %',fn;
   END IF;
 END LOOP;
 IF EXISTS (SELECT FROM apple.passes p JOIN public.cards c ON p.card=c.id WHERE c.program_id<>p.program)
    OR EXISTS (SELECT FROM public.wallet_jobs WHERE provider<>'GOOGLE') THEN
   RAISE EXCEPTION 'Liaison incohérente';
 END IF;
END $$;
SELECT 'Lot 05 validé' AS verification;
COMMIT;
