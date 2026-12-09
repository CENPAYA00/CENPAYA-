-- Ensure legacy marketplace readers see active paid and subscriber boosts from canonical boost records.
-- Financial charging remains exclusively in the Supabase financial Worker/RPCs.
CREATE OR REPLACE VIEW public.marketplace_listings
WITH (security_invoker = true)
AS
SELECT
  l.id, l.seller_id, l.category_id, l.title, l.description,
  CASE WHEN l.listing_type IN ('physical','digital') THEN 'product' ELSE l.listing_type END AS listing_type,
  l.condition, l.price_type, l.price AS price_amount, l.currency_code,
  l.location_country AS country_code, l.location_region AS region, l.location_city AS city,
  l.status, l.moderation_status, l.sale_state, l.sold_at, l.purge_after,
  l.published_at, l.created_at, l.updated_at, l.price_is_range, l.price_min, l.price_max,
  l.estimated_delivery_days, l.images_json, l.documents_json, l.hide_from_friends,
  l.delivery_required, l.availability, l.removed_at AS deleted_at, l.media_purged_at,
  l.is_demo, l.is_active,
  COALESCE(l.boosted_until, public.listing_boost_expiry(l.id)) AS boosted_until,
  COALESCE(l.boost_tier, (SELECT bc.tier_code FROM public.boost_charges bc
    WHERE bc.listing_id=l.id AND bc.status='charged' AND bc.expires_at>now()
    ORDER BY bc.expires_at DESC LIMIT 1),
    (SELECT sc.tier_code FROM public.subscriber_monthly_boost_claims sc
     WHERE sc.listing_id=l.id AND sc.expires_at>now()
     ORDER BY sc.expires_at DESC LIMIT 1)) AS boost_tier,
  COALESCE(l.boost_amount_paid, (SELECT bc.amount FROM public.boost_charges bc
    WHERE bc.listing_id=l.id AND bc.status='charged' AND bc.expires_at>now()
    ORDER BY bc.expires_at DESC LIMIT 1), 0) AS boost_amount_paid,
  COALESCE(l.boost_paid_at, (SELECT bc.charged_at FROM public.boost_charges bc
    WHERE bc.listing_id=l.id AND bc.status='charged' AND bc.expires_at>now()
    ORDER BY bc.expires_at DESC LIMIT 1)) AS boost_paid_at,
  l.location, l.category AS category_label,
  l.video_url, l.video_duration_seconds, l.video_thumb_url, l.removed_by
FROM public.listings AS l;
