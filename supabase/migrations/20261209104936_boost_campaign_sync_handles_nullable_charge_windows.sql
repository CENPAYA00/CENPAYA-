ALTER TABLE public.boost_campaigns
  DROP CONSTRAINT IF EXISTS boost_campaigns_boost_id_fkey,
  DROP CONSTRAINT IF EXISTS boost_campaigns_subscriber_claim_id_fkey;
ALTER TABLE public.boost_campaigns
  ADD CONSTRAINT boost_campaigns_boost_id_fkey
    FOREIGN KEY (boost_id) REFERENCES public.boost_charges(boost_id) ON DELETE RESTRICT,
  ADD CONSTRAINT boost_campaigns_subscriber_claim_id_fkey
    FOREIGN KEY (subscriber_claim_id) REFERENCES public.subscriber_monthly_boost_claims(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.sync_paid_boost_campaign()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  IF TG_OP='INSERT' AND NEW.status<>'charged' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW.status NOT IN ('charged','refunded') THEN RETURN NEW; END IF;
  IF NEW.status='charged' THEN
    v_start := COALESCE(NEW.starts_at,NEW.charged_at,now());
    v_end := COALESCE(NEW.expires_at,v_start+make_interval(hours=>COALESCE(NEW.duration_hours,72)));
    INSERT INTO public.boost_campaigns
      (boost_id,listing_id,owner_user_id,source,tier_code,amount,currency_code,starts_at,ends_at,status)
    VALUES
      (NEW.boost_id,NEW.listing_id,NEW.user_id,'paid',NEW.tier_code,NEW.amount,NEW.currency_code,v_start,v_end,'active')
    ON CONFLICT (boost_id) DO UPDATE SET
      listing_id=EXCLUDED.listing_id,owner_user_id=EXCLUDED.owner_user_id,tier_code=EXCLUDED.tier_code,
      amount=EXCLUDED.amount,currency_code=EXCLUDED.currency_code,starts_at=EXCLUDED.starts_at,
      ends_at=EXCLUDED.ends_at,
      status=CASE WHEN public.boost_campaigns.status='paused' THEN 'paused' ELSE 'active' END,
      updated_at=now();
  ELSIF NEW.status='refunded' THEN
    UPDATE public.boost_campaigns SET status='refunded',updated_at=now() WHERE boost_id=NEW.boost_id;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.sync_paid_boost_campaign() FROM PUBLIC,anon,authenticated;

INSERT INTO public.boost_campaigns
  (boost_id,listing_id,owner_user_id,source,tier_code,amount,currency_code,starts_at,ends_at,status)
SELECT bc.boost_id,bc.listing_id,bc.user_id,'paid',bc.tier_code,bc.amount,bc.currency_code,
  COALESCE(bc.starts_at,bc.charged_at,now()),
  COALESCE(bc.expires_at,COALESCE(bc.starts_at,bc.charged_at,now())+make_interval(hours=>COALESCE(bc.duration_hours,72))),
  CASE WHEN bc.status='refunded' THEN 'refunded'
       WHEN COALESCE(bc.expires_at,COALESCE(bc.starts_at,bc.charged_at,now())+make_interval(hours=>COALESCE(bc.duration_hours,72)))<=now()
         THEN 'expired' ELSE 'active' END
FROM public.boost_charges bc
WHERE bc.status IN ('charged','refunded')
ON CONFLICT (boost_id) DO NOTHING;
