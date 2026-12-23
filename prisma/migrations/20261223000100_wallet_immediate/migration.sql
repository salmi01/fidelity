-- Réserver aussi les mises à jour et désactivations ciblées, sans contourner le bail ou le délai de reprise.
CREATE OR REPLACE FUNCTION public.wallet_claim(target uuid)
RETURNS TABLE ("merchantId" uuid,"cardId" uuid,"programId" uuid,"merchantName" text,
  title text,color text,"rewardLabel" text,threshold integer,balance integer,version integer,
  "qrVersion" integer,"externalId" text,"leaseToken" uuid,deactivate boolean,pending boolean)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
  WITH candidate AS (
    SELECT j.card_id FROM public.wallet_jobs j
      JOIN public.wallet_passes w USING (merchant_id,card_id,provider)
    WHERE j.provider='GOOGLE' AND j.due_at<=now() AND j.attempts<5
      AND (j.lease_until IS NULL OR j.lease_until<=now())
      AND (target IS NULL OR j.card_id=target)
    ORDER BY j.deactivate DESC,(w.synced_version IS DISTINCT FROM j.target_version) DESC,j.due_at,j.card_id
    LIMIT CASE WHEN target IS NULL THEN 4 ELSE 1 END FOR UPDATE OF j SKIP LOCKED
  ), claimed AS (
    UPDATE public.wallet_jobs j SET lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds'
    FROM candidate k WHERE j.card_id=k.card_id AND j.provider='GOOGLE'
    RETURNING j.*
  )
  SELECT c.merchant_id,c.id,c.program_id,m.name,p.title,p.color,p.reward_label,p.threshold,c.balance,c.version,
    c.qr_version,w.external_id,j.lease_token,j.deactivate,w.state='PENDING'
    FROM claimed j JOIN public.wallet_passes w USING (merchant_id,card_id,provider)
    JOIN public.cards c ON (c.merchant_id,c.id)=(j.merchant_id,j.card_id)
    JOIN public.merchants m ON m.id=c.merchant_id
    JOIN public.programs p ON (p.merchant_id,p.id)=(c.merchant_id,c.program_id)
$$;
