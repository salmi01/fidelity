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

BEGIN;
GRANT EXECUTE ON FUNCTION public.actor_allowed(), public.creation_room(), public.shop_writable(uuid) TO dima_app;
GRANT USAGE ON SCHEMA public TO dima_platform;
GRANT SELECT ON merchants,memberships,programs,pilot_access TO dima_platform;
GRANT SELECT(merchant_id,created_at) ON cards TO dima_platform;
GRANT SELECT(id,merchant_id,kind,created_at,reverses_id) ON operations TO dima_platform;
GRANT UPDATE(status) ON merchants TO dima_platform;
GRANT INSERT,UPDATE(enabled) ON pilot_access TO dima_platform;
GRANT SELECT,INSERT,UPDATE ON platform_users TO dima_platform;
GRANT SELECT,INSERT ON platform_notes,platform_audit TO dima_platform;
DO $$
DECLARE tab text;
BEGIN
 FOREACH tab IN ARRAY ARRAY['merchants','memberships','programs','pilot_access','cards','operations'] LOOP
   EXECUTE format('DROP POLICY IF EXISTS platform_access ON %I', tab);
   EXECUTE format('CREATE POLICY platform_access ON %I TO dima_platform USING (true) WITH CHECK (true)', tab);
 END LOOP;
END $$;
COMMIT;

GRANT SELECT, UPDATE ON subscriptions TO dima_platform;
GRANT SELECT, INSERT ON payments TO dima_platform;

BEGIN;
GRANT UPDATE(sector,icon,logo_id) ON programs TO dima_app;
GRANT INSERT(id,merchant_id,png) ON program_logos TO dima_app;
GRANT EXECUTE ON FUNCTION public.can_design(uuid),public.design_access(uuid,text),public.program_logo(uuid),
  public.join_design(text),public.web_design(uuid,text),public.clean_logos(),public.claim_design(uuid),
  public.finish_design(uuid,uuid,integer,text),public.wallet_claim_branded(uuid),public.design_state(uuid) TO dima_app;
GRANT SELECT ON public.design_failures TO dima_operator;
GRANT EXECUTE ON FUNCTION public.retry_design(uuid) TO dima_operator;
COMMIT;

GRANT EXECUTE ON FUNCTION public.demo_command(text,text,text,jsonb,jsonb),
  public.demo_finish(uuid,uuid,integer,boolean),public.demo_clean() TO dima_app;

GRANT EXECUTE ON FUNCTION public.apple_issue(text,uuid,text,boolean),public.apple_read(text,uuid),
  public.apple_register(text,uuid,text,text),public.apple_list(text,text,bigint),
  public.apple_claim(text,uuid),public.apple_finish(uuid,text) TO dima_app;

GRANT EXECUTE ON FUNCTION public.visible_profile(jsonb),public.enriched_offer(text),public.save_shop_profile(uuid,jsonb,jsonb,integer),public.card_name(uuid,text,text),public.enriched_web(uuid,text),public.enriched_design(uuid),public.enriched_jobs(uuid) TO dima_app;
