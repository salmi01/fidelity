BEGIN;
ALTER TABLE public.merchants ADD COLUMN card_profile jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(card_profile)='object');
CREATE FUNCTION public.new_member_id() RETURNS text
LANGUAGE sql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
 SELECT right(replace(gen_random_uuid()::text,'-',''),20)
$$;
ALTER TABLE public.cards ADD COLUMN first_name text CHECK(length(first_name) BETWEEN 1 AND 20),
  ADD COLUMN member_id varchar(20) NOT NULL DEFAULT public.new_member_id();
CREATE UNIQUE INDEX cards_member_id_key ON public.cards(member_id);

CREATE FUNCTION public.visible_profile(profile jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
 SELECT coalesce(jsonb_object_agg(key,value->'value'),'{}') FROM jsonb_each(profile)
 WHERE value->'visible'='true'::jsonb AND key IN ('phone','whatsapp','maps','address','hours','description','website','instagram')
$$;

CREATE FUNCTION public.save_shop_profile(shop uuid, previous jsonb, replacement jsonb, expected_revision integer DEFAULT NULL) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT public.can_design(shop) THEN RETURN false; END IF;
 PERFORM FROM public.merchants WHERE id=shop FOR NO KEY UPDATE;
 PERFORM FROM public.programs WHERE merchant_id=shop AND (expected_revision IS NULL OR revision=expected_revision) FOR UPDATE;
 IF NOT FOUND OR NOT public.can_design(shop) THEN RETURN false; END IF;
 UPDATE public.merchants SET card_profile=replacement WHERE id=shop AND card_profile=previous;
 IF NOT FOUND THEN RETURN false; END IF;
 IF public.visible_profile(previous) IS DISTINCT FROM public.visible_profile(replacement) THEN
   UPDATE public.programs SET title=title WHERE merchant_id=shop;
 END IF;
 RETURN true;
END $$;

-- A name edit may arrive during a leased Google request. Schedule a second read
-- after that lease finishes, independently of the checkout ledger version.
ALTER TABLE public.wallet_jobs ADD COLUMN refresh_requested boolean NOT NULL DEFAULT false;
CREATE FUNCTION public.finish_profile_refresh() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NEW.lease_token IS DISTINCT FROM OLD.lease_token AND NEW.lease_token IS NOT NULL THEN
   NEW.refresh_requested:=false;
 ELSIF OLD.refresh_requested AND OLD.lease_token IS NOT NULL AND NEW.lease_token IS NULL AND NEW.last_error_code IS NULL THEN
   NEW.due_at:=now();
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER finish_profile_refresh BEFORE UPDATE OF lease_token ON public.wallet_jobs
 FOR EACH ROW EXECUTE FUNCTION public.finish_profile_refresh();
CREATE TRIGGER apple_name AFTER UPDATE OF first_name ON public.cards FOR EACH ROW
 WHEN (OLD.first_name IS DISTINCT FROM NEW.first_name) EXECUTE FUNCTION apple.changed();

CREATE FUNCTION public.card_name(target uuid, fingerprint text, desired text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM FROM public.web_design(target,fingerprint);
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.cards SET first_name=desired WHERE id=target AND first_name IS DISTINCT FROM desired;
 IF FOUND THEN
   UPDATE public.wallet_jobs SET refresh_requested=true, due_at=now(),attempts=0,last_error_code=NULL
   WHERE card_id=target AND provider='GOOGLE' AND NOT deactivate;
 END IF;
 RETURN true;
END $$;

CREATE FUNCTION public.enriched_offer(slug text) RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT to_jsonb(o)||jsonb_build_object('profile',public.visible_profile(m.card_profile))
 FROM public.join_design(slug) o JOIN public.programs p ON p.id=o."programId" JOIN public.merchants m ON m.id=p.merchant_id
$$;

CREATE FUNCTION public.enriched_web(target uuid, fingerprint text) RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT to_jsonb(w)||jsonb_build_object('profile',public.visible_profile(m.card_profile),'firstName',c.first_name,'memberId',c.member_id)
 FROM public.web_design(target,fingerprint) w JOIN public.cards c ON c.id=w."cardId" JOIN public.merchants m ON m.id=w."merchantId"
$$;

CREATE FUNCTION public.enriched_design(target uuid) RETURNS SETOF jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT to_jsonb(j)||jsonb_build_object('profile',public.visible_profile(m.card_profile),'ruleReward',p.reward_label,'ruleThreshold',p.threshold)
 FROM public.claim_design(target) j JOIN public.programs p ON p.id=j."programId" JOIN public.merchants m ON m.id=p.merchant_id
$$;
CREATE FUNCTION public.enriched_jobs(target uuid) RETURNS SETOF jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT to_jsonb(j)||jsonb_build_object('memberId',c.member_id,'firstName',c.first_name,'icon',p.icon)
 FROM public.wallet_claim_branded(target) j JOIN public.cards c ON c.id=j."cardId" JOIN public.programs p ON p.id=j."programId"
$$;
CREATE OR REPLACE FUNCTION public.apple_read(ns text, subject uuid) RETURNS jsonb
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 SELECT jsonb_build_object('serial',a.serial,'changed',a.changed,'ambiguous',a.uncertain,'revision',a.revision::text,
   'design',coalesce(s.design,jsonb_build_object('merchantName',m.name,'title',p.title,
     'icon',p.icon,'color',p.color,'rewardLabel',p.reward_label,'threshold',p.threshold)),
   'logo',encode(l.png,'base64'),'expires',s.expires,'step',s.step,'blocked',c.status='BLOCKED',
   'profile',public.visible_profile(m.card_profile),'memberId',c.member_id,'firstName',c.first_name,'balance',c.balance,'lookupCode',c.lookup_code,'qrVersion',c.qr_version,'cardId',c.id,'merchantId',c.merchant_id)
 FROM apple.current_pass a LEFT JOIN public.demo_sessions s ON s.generation=a.demo
 LEFT JOIN public.cards c ON c.id=a.card LEFT JOIN public.merchants m ON m.id=c.merchant_id
 LEFT JOIN public.programs p ON p.id=a.program LEFT JOIN public.program_logos l ON l.id=p.logo_id
 WHERE a.scope=ns AND a.serial=subject
$$;

-- Refresh common fields once, using the existing revision queues.
UPDATE public.programs p SET title=p.title WHERE p.status='ACTIVE' AND (
  EXISTS(SELECT FROM public.wallet_designs d WHERE d.program_id=p.id AND d.synced_revision IS NOT NULL)
  OR EXISTS(SELECT FROM apple.passes a WHERE a.program=p.id)
);
REVOKE ALL ON FUNCTION public.new_member_id(),public.finish_profile_refresh(),public.visible_profile(jsonb),public.enriched_offer(text),public.save_shop_profile(uuid,jsonb,jsonb,integer),public.card_name(uuid,text,text),public.enriched_web(uuid,text),public.enriched_design(uuid),public.enriched_jobs(uuid) FROM PUBLIC;
COMMIT;
