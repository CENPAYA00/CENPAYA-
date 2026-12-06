-- Enable the existing freelance service categories.
-- Keep digital product categories disabled until their separate rollout is approved.
UPDATE public.listing_categories
SET is_active = true,
    status = 'active',
    updated_at = now()
WHERE listing_type = 'service'
  AND (is_active IS DISTINCT FROM true OR status IS DISTINCT FROM 'active');
