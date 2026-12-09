CREATE OR REPLACE FUNCTION public.record_boost_campaign_conversion()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.escrow_status='released' AND OLD.escrow_status IS DISTINCT FROM NEW.escrow_status THEN
    INSERT INTO public.boost_campaign_events(campaign_id,user_id,event_type,surface,created_at)
    SELECT c.id,NEW.buyer_id,'conversion','listing_detail',now()
    FROM public.boost_campaigns c
    WHERE c.listing_id=NEW.listing_id
      AND c.starts_at<=NEW.created_at
      AND c.ends_at>NEW.created_at
      AND c.status IN ('active','expired','paused')
    ORDER BY c.starts_at DESC
    LIMIT 1
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.record_boost_campaign_conversion() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS orders_boost_campaign_conversion ON public.orders;
CREATE TRIGGER orders_boost_campaign_conversion
AFTER UPDATE OF escrow_status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.record_boost_campaign_conversion();
