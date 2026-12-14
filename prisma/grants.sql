-- Exécuter avec le propriétaire des tables après les migrations.
BEGIN;
GRANT USAGE ON SCHEMA public TO dima_app, dima_operator;
GRANT SELECT ON public.merchants, public.memberships, public.pilot_access TO dima_app;
GRANT EXECUTE ON FUNCTION public.open_merchant(text, text, text) TO dima_app;
GRANT SELECT, INSERT, UPDATE (enabled) ON public.pilot_access TO dima_operator;
DROP POLICY IF EXISTS manage_pilot ON public.pilot_access;
CREATE POLICY manage_pilot ON public.pilot_access TO dima_operator
  USING (true) WITH CHECK (true);
COMMIT;
