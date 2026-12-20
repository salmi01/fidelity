-- Exécuter avec le propriétaire des tables après les migrations.
BEGIN;
GRANT USAGE ON SCHEMA public TO dima_app, dima_operator;
GRANT SELECT ON public.merchants, public.memberships, public.pilot_access TO dima_app;
GRANT EXECUTE ON FUNCTION public.open_merchant(text, text, text) TO dima_app;
GRANT SELECT, INSERT ON public.operations TO dima_app;
GRANT EXECUTE ON FUNCTION public.checkout_card(uuid,uuid,text) TO dima_app;
GRANT EXECUTE ON FUNCTION public.team_members(uuid,uuid), public.use_invite(text,boolean),
  public.revoke_staff(uuid,uuid), public.block_card(uuid,uuid,text) TO dima_app;
GRANT SELECT (id,merchant_id,created_by,created_at,expires_at,consumed_at,revoked_at),
  INSERT (merchant_id,created_by,token_hash), UPDATE (revoked_at) ON public.invitations TO dima_app;
GRANT SELECT ON public.owner_cards TO dima_app;
GRANT EXECUTE ON FUNCTION public.wallet_prepare(uuid,text,text), public.wallet_claim(uuid),
  public.wallet_finish(uuid,uuid,integer,boolean,text) TO dima_app;
GRANT EXECUTE ON FUNCTION public.wallet_retry(uuid,uuid) TO dima_operator;
GRANT EXECUTE ON FUNCTION public.wallet_claim_display(uuid) TO dima_app;
GRANT SELECT ON public.wallet_failures TO dima_operator;
GRANT SELECT, UPDATE (title,color,reward_label,threshold,status,activated_at) ON public.programs TO dima_app;
GRANT EXECUTE ON FUNCTION public.join_offer(text), public.issue_card(text,text,text,text),
  public.recover_card(text,text), public.read_web_card(uuid,text), public.count_attempt(text) TO dima_app;
GRANT SELECT, INSERT, UPDATE (enabled) ON public.pilot_access TO dima_operator;
DROP POLICY IF EXISTS manage_pilot ON public.pilot_access;
CREATE POLICY manage_pilot ON public.pilot_access TO dima_operator
  USING (true) WITH CHECK (true);
COMMIT;
