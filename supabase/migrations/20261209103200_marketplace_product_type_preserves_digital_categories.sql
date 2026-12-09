-- Preserve physical vs digital catalogue semantics behind the product API type.
CREATE OR REPLACE FUNCTION public.marketplace_listings_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  v_listing_type text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT c.listing_type INTO v_listing_type
    FROM public.listing_categories c
    WHERE c.id = NEW.category_id;
    IF NEW.listing_type = 'product' THEN
      v_listing_type := COALESCE(v_listing_type, 'physical');
    ELSE
      v_listing_type := NEW.listing_type;
    END IF;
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
    IF NEW.listing_type IS DISTINCT FROM OLD.listing_type OR NEW.category_id IS DISTINCT FROM OLD.category_id THEN
      SELECT c.listing_type INTO v_listing_type
      FROM public.listing_categories c
      WHERE c.id = NEW.category_id;
      IF NEW.listing_type = 'product' THEN
        v_listing_type := COALESCE(v_listing_type, 'physical');
      ELSE
        v_listing_type := NEW.listing_type;
      END IF;
    END IF;
    UPDATE public.listings AS l SET
      seller_id=NEW.seller_id, category_id=NEW.category_id, title=NEW.title, description=NEW.description,
      listing_type=COALESCE(v_listing_type,l.listing_type),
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
