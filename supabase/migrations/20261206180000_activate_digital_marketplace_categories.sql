-- Enable the existing digital marketplace categories after explicit rollout approval.
-- Physical and freelance-service categories are managed by their own activation migrations.
UPDATE public.listing_categories
SET is_active = true,
    status = 'active',
    updated_at = now()
WHERE listing_type = 'digital'
  AND (is_active IS DISTINCT FROM true OR status IS DISTINCT FROM 'active');
