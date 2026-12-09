-- Supabase-native compatibility surface for Workers still consuming the marketplace API contract.
-- Source of truth remains public.listings and public.listing_categories; no duplicate data store.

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
  l.is_demo, l.is_active, l.boosted_until, l.boost_tier, l.boost_amount_paid,
  l.boost_paid_at, l.location, l.category AS category_label,
  l.video_url, l.video_duration_seconds, l.video_thumb_url, l.removed_by
FROM public.listings AS l;

CREATE OR REPLACE FUNCTION public.marketplace_listings_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE v_listing_type text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_listing_type := CASE WHEN NEW.listing_type = 'product' THEN 'physical' ELSE NEW.listing_type END;
    INSERT INTO public.listings (
      id, seller_id, category_id, title, description, listing_type, condition,
      price_type, price, currency_code, location_country, location_region, location_city,
      status, moderation_status, sale_state, sold_at, purge_after, published_at,
      created_at, updated_at, price_is_range, price_min, price_max, estimated_delivery_days,
      images_json, documents_json, hide_from_friends, delivery_required, availability,
      removed_at, media_purged_at, is_demo, is_active, location, category,
      video_url, video_duration_seconds, video_thumb_url, removed_by
    ) VALUES (
      NEW.id, NEW.seller_id, NEW.category_id, NEW.title, NEW.description,
      COALESCE(v_listing_type, 'physical'), NEW.condition, COALESCE(NEW.price_type, 'fixed'),
      NEW.price_amount, COALESCE(NEW.currency_code, 'XAF'), NEW.country_code, NEW.region, NEW.city,
      COALESCE(NEW.status, 'draft'), COALESCE(NEW.moderation_status, 'pending'),
      COALESCE(NEW.sale_state, 'available'), NEW.sold_at, NEW.purge_after, NEW.published_at,
      COALESCE(NEW.created_at, now()), COALESCE(NEW.updated_at, now()),
      COALESCE(NEW.price_is_range, false), NEW.price_min, NEW.price_max, NEW.estimated_delivery_days,
      NEW.images_json, COALESCE(NEW.documents_json, '[]'::jsonb), COALESCE(NEW.hide_from_friends, false),
      COALESCE(NEW.delivery_required, true), COALESCE(NEW.availability, 'single'),
      NEW.deleted_at, NEW.media_purged_at, COALESCE(NEW.is_demo, false), COALESCE(NEW.is_active, true),
      COALESCE(NEW.location, 'Douala'), NEW.category_label,
      NEW.video_url, NEW.video_duration_seconds, NEW.video_thumb_url, NEW.removed_by
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.listings AS l SET
      seller_id=NEW.seller_id, category_id=NEW.category_id, title=NEW.title, description=NEW.description,
      listing_type=CASE WHEN NEW.listing_type IS DISTINCT FROM OLD.listing_type
        THEN CASE WHEN NEW.listing_type='product' THEN 'physical' ELSE NEW.listing_type END ELSE l.listing_type END,
      condition=NEW.condition, price_type=NEW.price_type, price=NEW.price_amount,
      currency_code=NEW.currency_code, location_country=NEW.country_code, location_region=NEW.region,
      location_city=NEW.city, status=NEW.status, moderation_status=NEW.moderation_status,
      sale_state=NEW.sale_state, sold_at=NEW.sold_at, purge_after=NEW.purge_after,
      published_at=NEW.published_at, updated_at=COALESCE(NEW.updated_at,now()),
      price_is_range=NEW.price_is_range, price_min=NEW.price_min, price_max=NEW.price_max,
      estimated_delivery_days=NEW.estimated_delivery_days, images_json=NEW.images_json,
      documents_json=NEW.documents_json, hide_from_friends=NEW.hide_from_friends,
      delivery_required=NEW.delivery_required, availability=NEW.availability,
      removed_at=NEW.deleted_at, media_purged_at=NEW.media_purged_at, is_demo=NEW.is_demo,
      is_active=NEW.is_active, location=NEW.location, category=NEW.category_label,
      video_url=NEW.video_url, video_duration_seconds=NEW.video_duration_seconds,
      video_thumb_url=NEW.video_thumb_url, removed_by=NEW.removed_by
    WHERE l.id=OLD.id;
    RETURN NEW;
  ELSIF TG_OP='DELETE' THEN
    DELETE FROM public.listings WHERE id=OLD.id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS marketplace_listings_write_trigger ON public.marketplace_listings;
CREATE TRIGGER marketplace_listings_write_trigger
INSTEAD OF INSERT OR UPDATE OR DELETE ON public.marketplace_listings
FOR EACH ROW EXECUTE FUNCTION public.marketplace_listings_write();

CREATE OR REPLACE VIEW public.marketplace_categories
WITH (security_invoker = true)
AS
SELECT c.id,c.parent_id,c.display_name AS name,c.slug,c.description,
  CASE WHEN c.listing_type IN ('physical','digital') THEN 'product' ELSE c.listing_type END AS category_type,
  c.display_order AS position,c.icon,c.section,c.status
FROM public.listing_categories c;

CREATE OR REPLACE VIEW public.public_marketplace_search
WITH (security_invoker = true)
AS
SELECT l.id AS listing_id,l.title AS product_title,l.price AS product_price,l.category_id,
  l.location_country AS country_code,
  CASE WHEN l.listing_type IN ('physical','digital') THEN 'product' ELSE l.listing_type END AS listing_type,
  (public.listing_boost_expiry(l.id) IS NOT NULL) AS is_boosted,
  COALESCE(l.published_at,l.created_at) AS published_date
FROM public.listings l;

GRANT SELECT,INSERT,UPDATE,DELETE ON public.marketplace_listings TO service_role;
GRANT SELECT ON public.marketplace_categories,public.public_marketplace_search TO service_role;
