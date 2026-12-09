CREATE TABLE IF NOT EXISTS public.boost_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boost_id uuid UNIQUE REFERENCES public.boost_charges(boost_id) ON DELETE SET NULL,
  subscriber_claim_id uuid UNIQUE REFERENCES public.subscriber_monthly_boost_claims(id) ON DELETE SET NULL,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  source text NOT NULL CHECK (source IN ('paid','subscriber_monthly')),
  tier_code text NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency_code text NOT NULL DEFAULT 'XAF',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','expired','refunded','removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT boost_campaigns_single_source CHECK (
    (source='paid' AND boost_id IS NOT NULL AND subscriber_claim_id IS NULL) OR
    (source='subscriber_monthly' AND subscriber_claim_id IS NOT NULL AND boost_id IS NULL)
  ),
  CONSTRAINT boost_campaigns_valid_window CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS boost_campaigns_active_placement_idx ON public.boost_campaigns(status,starts_at,ends_at,listing_id);
CREATE INDEX IF NOT EXISTS boost_campaigns_owner_idx ON public.boost_campaigns(owner_user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS public.boost_campaign_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.boost_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('impression','click','conversion')),
  surface text NOT NULL CHECK (surface IN ('home_feed','marketplace','search','listing_detail')),
  event_day date NOT NULL DEFAULT current_date,
  event_key text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT boost_campaign_event_key_nonempty CHECK (event_key IS NULL OR length(event_key) BETWEEN 8 AND 100)
);
CREATE UNIQUE INDEX IF NOT EXISTS boost_campaign_events_event_key_idx ON public.boost_campaign_events(event_key) WHERE event_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS boost_campaign_events_daily_dedupe_idx ON public.boost_campaign_events(campaign_id,user_id,event_type,surface,event_day);
CREATE INDEX IF NOT EXISTS boost_campaign_events_report_idx ON public.boost_campaign_events(campaign_id,event_type,created_at DESC);
ALTER TABLE public.boost_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boost_campaign_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.boost_campaigns,public.boost_campaign_events FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.boost_campaigns,public.boost_campaign_events TO service_role;
CREATE OR REPLACE FUNCTION public.sync_paid_boost_campaign()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $function$
BEGIN
 IF TG_OP='INSERT' AND NEW.status<>'charged' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND NEW.status NOT IN ('charged','refunded') THEN RETURN NEW; END IF;
 IF NEW.status='charged' THEN
  INSERT INTO public.boost_campaigns(boost_id,listing_id,owner_user_id,source,tier_code,amount,currency_code,starts_at,ends_at,status)
  VALUES(NEW.boost_id,NEW.listing_id,NEW.user_id,'paid',NEW.tier_code,NEW.amount,NEW.currency_code,
   COALESCE(NEW.starts_at,now()),COALESCE(NEW.expires_at,NEW.starts_at+make_interval(hours=>COALESCE(NEW.duration_hours,72))),'active')
  ON CONFLICT(boost_id) DO UPDATE SET listing_id=EXCLUDED.listing_id,owner_user_id=EXCLUDED.owner_user_id,
   tier_code=EXCLUDED.tier_code,amount=EXCLUDED.amount,currency_code=EXCLUDED.currency_code,
   starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,
   status=CASE WHEN public.boost_campaigns.status='paused' THEN 'paused' ELSE 'active' END,updated_at=now();
 ELSIF NEW.status='refunded' THEN
  UPDATE public.boost_campaigns SET status='refunded',updated_at=now() WHERE boost_id=NEW.boost_id;
 END IF;
 RETURN NEW;
END;$function$;
REVOKE ALL ON FUNCTION public.sync_paid_boost_campaign() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS boost_charges_campaign_sync ON public.boost_charges;
CREATE TRIGGER boost_charges_campaign_sync AFTER INSERT OR UPDATE OF status,starts_at,expires_at ON public.boost_charges
FOR EACH ROW EXECUTE FUNCTION public.sync_paid_boost_campaign();
CREATE OR REPLACE FUNCTION public.sync_subscriber_boost_campaign()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $function$
BEGIN
 INSERT INTO public.boost_campaigns(subscriber_claim_id,listing_id,owner_user_id,source,tier_code,amount,currency_code,starts_at,ends_at,status)
 VALUES(NEW.id,NEW.listing_id,NEW.user_id,'subscriber_monthly',NEW.tier_code,0,'XAF',NEW.starts_at,NEW.expires_at,'active')
 ON CONFLICT(subscriber_claim_id) DO UPDATE SET listing_id=EXCLUDED.listing_id,owner_user_id=EXCLUDED.owner_user_id,
 tier_code=EXCLUDED.tier_code,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,updated_at=now();
 RETURN NEW;
END;$function$;
REVOKE ALL ON FUNCTION public.sync_subscriber_boost_campaign() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS subscriber_boost_campaign_sync ON public.subscriber_monthly_boost_claims;
CREATE TRIGGER subscriber_boost_campaign_sync AFTER INSERT OR UPDATE OF starts_at,expires_at ON public.subscriber_monthly_boost_claims
FOR EACH ROW EXECUTE FUNCTION public.sync_subscriber_boost_campaign();
INSERT INTO public.boost_campaigns(boost_id,listing_id,owner_user_id,source,tier_code,amount,currency_code,starts_at,ends_at,status)
SELECT bc.boost_id,bc.listing_id,bc.user_id,'paid',bc.tier_code,bc.amount,bc.currency_code,
 COALESCE(bc.starts_at,bc.charged_at),COALESCE(bc.expires_at,bc.charged_at+make_interval(hours=>COALESCE(bc.duration_hours,72))),
 CASE WHEN bc.status='refunded' THEN 'refunded' WHEN bc.expires_at<=now() THEN 'expired' ELSE 'active' END
FROM public.boost_charges bc WHERE bc.status IN ('charged','refunded') AND bc.expires_at IS NOT NULL ON CONFLICT(boost_id) DO NOTHING;
INSERT INTO public.boost_campaigns(subscriber_claim_id,listing_id,owner_user_id,source,tier_code,amount,currency_code,starts_at,ends_at,status)
SELECT sc.id,sc.listing_id,sc.user_id,'subscriber_monthly',sc.tier_code,0,'XAF',sc.starts_at,sc.expires_at,
 CASE WHEN sc.expires_at<=now() THEN 'expired' ELSE 'active' END
FROM public.subscriber_monthly_boost_claims sc ON CONFLICT(subscriber_claim_id) DO NOTHING;
