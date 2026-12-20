BEGIN;
-- Le code n'est accessible que dans le lot réservé par wallet_claim.
CREATE FUNCTION public.wallet_claim_display(target uuid)
RETURNS TABLE ("merchantId" uuid,"cardId" uuid,"programId" uuid,"merchantName" text,
  title text,color text,"rewardLabel" text,threshold integer,balance integer,version integer,
  "qrVersion" integer,"externalId" text,"leaseToken" uuid,deactivate boolean,pending boolean,
  "lookupCode" text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  SELECT job.*, c.lookup_code
  FROM public.wallet_claim(target) job
  JOIN public.cards c ON (c.merchant_id,c.id)=(job."merchantId",job."cardId")
$$;
REVOKE ALL ON FUNCTION public.wallet_claim_display(uuid) FROM PUBLIC;
COMMIT;
