ALTER TABLE public.boost_campaigns
  ADD COLUMN IF NOT EXISTS target_country varchar(2),
  ADD COLUMN IF NOT EXISTS target_city text,
  ADD COLUMN IF NOT EXISTS target_category_id uuid REFERENCES public.listing_categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS boost_campaigns_target_country_idx
  ON public.boost_campaigns(target_country,status,starts_at,ends_at);
CREATE OR REPLACE FUNCTION public.expire_boost_campaigns()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $function$
DECLARE v_count integer;
BEGIN
  UPDATE public.boost_campaigns SET status='expired',updated_at=now()
  WHERE status='active' AND ends_at<=now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;$function$;
REVOKE ALL ON FUNCTION public.expire_boost_campaigns() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.expire_boost_campaigns() TO service_role;
