-- Allow service sellers to manage only packages attached to their own service listings.
-- This migration is committed to the repository; it is not applied to the live database here.

ALTER TABLE public.marketplace_listing_packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS marketplace_packages_insert_own_service ON public.marketplace_listing_packages;
CREATE POLICY marketplace_packages_insert_own_service
ON public.marketplace_listing_packages
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.listings AS l
    WHERE l.id = listing_id
      AND l.seller_id = (SELECT auth.uid())
      AND l.listing_type = 'service'
      AND l.removed_at IS NULL
  )
);

DROP POLICY IF EXISTS marketplace_packages_update_own_service ON public.marketplace_listing_packages;
CREATE POLICY marketplace_packages_update_own_service
ON public.marketplace_listing_packages
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.listings AS l
    WHERE l.id = listing_id
      AND l.seller_id = (SELECT auth.uid())
      AND l.listing_type = 'service'
      AND l.removed_at IS NULL
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.listings AS l
    WHERE l.id = listing_id
      AND l.seller_id = (SELECT auth.uid())
      AND l.listing_type = 'service'
      AND l.removed_at IS NULL
  )
);

DROP POLICY IF EXISTS marketplace_packages_delete_own_service ON public.marketplace_listing_packages;
CREATE POLICY marketplace_packages_delete_own_service
ON public.marketplace_listing_packages
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.listings AS l
    WHERE l.id = listing_id
      AND l.seller_id = (SELECT auth.uid())
      AND l.listing_type = 'service'
      AND l.removed_at IS NULL
  )
);
