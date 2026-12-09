-- A paused campaign must stop all boosted placement surfaces, not only the sponsored feed.
CREATE OR REPLACE FUNCTION public.listing_boost_expiry(p_listing_id uuid)
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT max(active_window.expires_at)
  FROM (
    SELECT bc.expires_at
    FROM public.boost_charges bc
    JOIN public.boost_campaigns campaign ON campaign.boost_id=bc.boost_id
    WHERE bc.listing_id=p_listing_id
      AND bc.status='charged'
      AND campaign.status='active'
      AND campaign.starts_at<=now()
      AND campaign.ends_at>now()
    UNION ALL
    SELECT sc.expires_at
    FROM public.subscriber_monthly_boost_claims sc
    JOIN public.boost_campaigns campaign ON campaign.subscriber_claim_id=sc.id
    WHERE sc.listing_id=p_listing_id
      AND campaign.status='active'
      AND campaign.starts_at<=now()
      AND campaign.ends_at>now()
  ) active_window
  WHERE active_window.expires_at>now()
$function$;

CREATE OR REPLACE VIEW public.marketplace_listings
WITH (security_invoker = true)
AS
SELECT
  l.id,l.seller_id,l.category_id,l.title,l.description,
  CASE WHEN l.listing_type IN ('physical','digital') THEN 'product' ELSE l.listing_type END AS listing_type,
  l.condition,l.price_type,l.price AS price_amount,l.currency_code,
  l.location_country AS country_code,l.location_region AS region,l.location_city AS city,
  l.status,l.moderation_status,l.sale_state,l.sold_at,l.purge_after,l.published_at,
  l.created_at,l.updated_at,l.price_is_range,l.price_min,l.price_max,l.estimated_delivery_days,
  l.images_json,l.documents_json,l.hide_from_friends,l.delivery_required,l.availability,
  l.removed_at AS deleted_at,l.media_purged_at,l.is_demo,l.is_active,
  public.listing_boost_expiry(l.id) AS boosted_until,
  CASE WHEN public.listing_boost_expiry(l.id) IS NULL THEN NULL
    ELSE COALESCE(
      (SELECT bc.tier_code FROM public.boost_charges bc
       JOIN public.boost_campaigns c ON c.boost_id=bc.boost_id
       WHERE bc.listing_id=l.id AND bc.status='charged' AND c.status='active'
       ORDER BY bc.expires_at DESC LIMIT 1),
      (SELECT sc.tier_code FROM public.subscriber_monthly_boost_claims sc
       JOIN public.boost_campaigns c ON c.subscriber_claim_id=sc.id
       WHERE sc.listing_id=l.id AND c.status='active'
       ORDER BY sc.expires_at DESC LIMIT 1)
    ) END AS boost_tier,
  CASE WHEN public.listing_boost_expiry(l.id) IS NULL THEN 0::numeric
    ELSE COALESCE((SELECT bc.amount::numeric FROM public.boost_charges bc
      JOIN public.boost_campaigns c ON c.boost_id=bc.boost_id
      WHERE bc.listing_id=l.id AND bc.status='charged' AND c.status='active'
      ORDER BY bc.expires_at DESC LIMIT 1),0::numeric) END AS boost_amount_paid,
  CASE WHEN public.listing_boost_expiry(l.id) IS NULL THEN NULL
    ELSE (SELECT bc.charged_at FROM public.boost_charges bc
      JOIN public.boost_campaigns c ON c.boost_id=bc.boost_id
      WHERE bc.listing_id=l.id AND bc.status='charged' AND c.status='active'
      ORDER BY bc.expires_at DESC LIMIT 1) END AS boost_paid_at,
  l.location,l.category AS category_label,l.video_url,l.video_duration_seconds,l.video_thumb_url,l.removed_by
FROM public.listings l;

CREATE OR REPLACE VIEW public.public_marketplace_search
WITH (security_invoker = true)
AS
SELECT l.id AS listing_id,l.title AS product_title,l.price AS product_price,l.category_id,
  l.location_country AS country_code,
  CASE WHEN l.listing_type IN ('physical','digital') THEN 'product' ELSE l.listing_type END AS listing_type,
  public.listing_boost_expiry(l.id) IS NOT NULL AS is_boosted,
  COALESCE(l.published_at,l.created_at) AS published_date
FROM public.listings l;

GRANT SELECT,INSERT,UPDATE,DELETE ON public.marketplace_listings TO service_role;
GRANT SELECT ON public.marketplace_categories,public.public_marketplace_search TO service_role;
