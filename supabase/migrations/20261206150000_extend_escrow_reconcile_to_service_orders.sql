-- Extend escrow reconciliation to service orders and keep product disputes scoped.
-- Read-only diagnostics: this function reports discrepancies and never changes balances.

CREATE OR REPLACE FUNCTION public.escrow_reconcile()
RETURNS TABLE(order_id uuid, problem text)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  -- Product escrow hold must have a ledger hold.
  SELECT o.id, 'no ESCROW_HOLD ledger entry'::text
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id AND l.entry_type = 'ESCROW_HOLD'
    )

  UNION ALL
  SELECT o.id, 'released without seller payout'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status IN ('released', 'auto_released_48h')
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id AND l.entry_type = 'ESCROW_PAYOUT'
    )

  UNION ALL
  SELECT o.id, 'refunded without reversal entry'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status IN ('auto_refunded_48h', 'buyer_cancelled', 'seller_rejected', 'agent_voided')
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id AND l.entry_type IN ('REVERSAL', 'ESCROW_PAYOUT')
    )

  UNION ALL
  SELECT o.id, 'disputed but no active product dispute'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status = 'disputed'
    AND NOT EXISTS (
      SELECT 1 FROM public.order_disputes d
      WHERE d.order_id = o.id AND d.order_type = 'product'
        AND d.status IN ('open', 'under_review', 'escalated')
    )

  UNION ALL
  -- Service escrow must also have a hold entry.
  SELECT s.id, 'service order has no ESCROW_HOLD ledger entry'
  FROM public.service_orders s
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = s.id AND l.entry_type = 'ESCROW_HOLD'
    )

  UNION ALL
  -- The aggregate service payout ledger must equal the amount recorded as released.
  SELECT s.id, 'service released amount does not match ESCROW_PAYOUT ledger'
  FROM public.service_orders s
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND s.released_amount <> COALESCE((
      SELECT SUM(l.amount_mutated)
      FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = s.id AND l.entry_type = 'ESCROW_PAYOUT'
    ), 0)

  UNION ALL
  SELECT s.id, 'closed service refund has no REVERSAL ledger entry'
  FROM public.service_orders s
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND s.escrow_status IN ('refunded', 'deadline_refunded')
    AND s.refunded_amount > 0
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = s.id AND l.entry_type = 'REVERSAL'
    )

  UNION ALL
  SELECT s.id, 'service order is disputed but has no active service dispute'
  FROM public.service_orders s
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND s.escrow_status = 'disputed'
    AND NOT EXISTS (
      SELECT 1 FROM public.order_disputes d
      WHERE d.order_id = s.id AND d.order_type = 'service'
        AND d.status IN ('open', 'under_review', 'escalated')
    )
$function$;

REVOKE ALL ON FUNCTION public.escrow_reconcile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.escrow_reconcile() TO authenticated, service_role;
