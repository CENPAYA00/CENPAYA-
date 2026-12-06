-- Correct the product escrow reconciliation check so a service dispute with
-- a coincidentally matching UUID cannot hide a missing product dispute.
-- Repository hardening follow-up; this migration has NOT been applied to production.

CREATE OR REPLACE FUNCTION public.escrow_reconcile()
RETURNS TABLE(order_id uuid, problem text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT o.id, 'no ESCROW_HOLD ledger entry'::text
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND NOT EXISTS (
      SELECT 1
      FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id
        AND l.entry_type = 'ESCROW_HOLD'
    )

  UNION ALL

  SELECT o.id, 'released without seller payout'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status IN ('released','auto_released_48h')
    AND NOT EXISTS (
      SELECT 1
      FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id
        AND l.entry_type = 'ESCROW_PAYOUT'
    )

  UNION ALL

  SELECT o.id, 'refunded without reversal entry'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status IN (
      'auto_refunded_48h','buyer_cancelled','seller_rejected','agent_voided'
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id
        AND l.entry_type IN ('REVERSAL','ESCROW_PAYOUT')
    )

  UNION ALL

  SELECT o.id, 'disputed but no active product dispute'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status = 'disputed'
    AND NOT EXISTS (
      SELECT 1
      FROM public.order_disputes d
      WHERE d.order_type = 'product'
        AND d.order_id = o.id
        AND d.status IN ('open','under_review','escalated')
    );
$$;

REVOKE ALL ON FUNCTION public.escrow_reconcile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.escrow_reconcile() TO authenticated, service_role;
