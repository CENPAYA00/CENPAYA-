-- Escrow hardening part 2.
-- This records the live migration version 20261206115533 in GitHub.
-- Production already reports this migration as applied; this file is repository
-- source recovery and is not intended to be re-run against the live database.

-- 1. Untrusted (client) order inserts can never choose status, confirmations or delivery flags.
CREATE OR REPLACE FUNCTION public.orders_sanitize_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.is_payment_worker() THEN
    NEW.escrow_status := 'hold';
    NEW.dispute_hold := false;
    NEW.buyer_confirmed_received := false;
    NEW.buyer_confirmed_received_at := NULL;
    NEW.seller_confirmed_delivered := false;
    NEW.seller_confirmed_delivered_at := NULL;
    NEW.delivery_proof_verified := false;
    NEW.delivery_verified_at := NULL;
    NEW.auto_release_deadline_at := NULL;
    NEW.photo_proof_url := NULL;
    NEW.photo_proof_hash := NULL;
    NEW.delivery_method := NULL;
    NEW.tracking_number := NULL;
    NEW.estimated_delivery_at := NULL;
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.orders_sanitize_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_a_orders_sanitize_insert ON public.orders;
CREATE TRIGGER trg_a_orders_sanitize_insert
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.orders_sanitize_insert();

-- 2. State machine: finished orders are final; only listed transitions are allowed.
CREATE OR REPLACE FUNCTION public.enforce_escrow_state_machine() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.escrow_status IS NOT DISTINCT FROM OLD.escrow_status THEN
    RETURN NEW;
  END IF;

  IF OLD.escrow_status IN (
    'released','auto_refunded_48h','auto_released_48h',
    'buyer_cancelled','seller_rejected','agent_voided'
  ) THEN
    RAISE EXCEPTION 'escrow terminal: % cannot change to %',
      OLD.escrow_status, NEW.escrow_status;
  END IF;

  IF OLD.escrow_status = 'hold'
     AND NEW.escrow_status NOT IN (
       'released','auto_refunded_48h','auto_released_48h',
       'buyer_cancelled','seller_rejected','agent_voided','disputed'
     ) THEN
    RAISE EXCEPTION 'invalid transition from hold to %', NEW.escrow_status;
  END IF;

  IF OLD.escrow_status = 'disputed'
     AND NEW.escrow_status NOT IN (
       'hold','released','auto_refunded_48h',
       'buyer_cancelled','seller_rejected','agent_voided'
     ) THEN
    RAISE EXCEPTION 'invalid transition from disputed to %', NEW.escrow_status;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_orders_state_machine ON public.orders;
CREATE TRIGGER trg_orders_state_machine
BEFORE UPDATE OF escrow_status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_escrow_state_machine();

-- 3. Remove unused legacy helpers only when no trigger calls them.
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'release_escrow_on_status_change',
    'require_delivery_before_release',
    'set_auto_release_deadline'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger t
      JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE p.proname = f AND NOT t.tgisinternal
    ) THEN
      EXECUTE format('DROP FUNCTION IF EXISTS public.%I()', f);
    END IF;
  END LOOP;
END $$;

-- 4. Least-privilege cleanup.
REVOKE ALL ON
  public.transactional_ledger,
  public.orders,
  public.order_disputes,
  public.wallets,
  public.wallet_historical_ledger,
  public.service_orders,
  public.service_order_milestones
FROM anon;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON public.transactional_ledger FROM authenticated;

REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER
ON public.orders, public.order_disputes FROM authenticated;

-- 5. Money sanity constraints.
ALTER TABLE public.orders
  ADD CONSTRAINT orders_amount_positive
    CHECK (amount > 0) NOT VALID,
  ADD CONSTRAINT orders_fee_nonnegative
    CHECK (COALESCE(platform_fee, 0) >= 0) NOT VALID,
  ADD CONSTRAINT orders_total_covers_amount
    CHECK (total_amount IS NULL OR total_amount >= amount) NOT VALID;

ALTER TABLE public.orders VALIDATE CONSTRAINT orders_amount_positive;
ALTER TABLE public.orders VALIDATE CONSTRAINT orders_fee_nonnegative;
ALTER TABLE public.orders VALIDATE CONSTRAINT orders_total_covers_amount;

-- 6. Reconciliation: rows returned indicate a potential accounting inconsistency.
CREATE OR REPLACE FUNCTION public.escrow_reconcile()
RETURNS TABLE(order_id uuid, problem text)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT o.id, 'no ESCROW_HOLD ledger entry'::text
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id
        AND l.entry_type = 'ESCROW_HOLD'
    )
  UNION ALL
  SELECT o.id, 'released without seller payout'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status IN ('released','auto_released_48h')
    AND NOT EXISTS (
      SELECT 1 FROM public.wallet_historical_ledger l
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
      SELECT 1 FROM public.wallet_historical_ledger l
      WHERE l.associated_reference_id = o.id
        AND l.entry_type IN ('REVERSAL','ESCROW_PAYOUT')
    )
  UNION ALL
  SELECT o.id, 'disputed but no active dispute'
  FROM public.orders o
  WHERE (public.is_super_admin() OR public.is_payment_worker())
    AND o.escrow_status = 'disputed'
    AND NOT EXISTS (
      SELECT 1 FROM public.order_disputes d
      WHERE d.order_id = o.id
        AND d.status IN ('open','under_review','escalated')
    );
$$;

REVOKE ALL ON FUNCTION public.escrow_reconcile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.escrow_reconcile() TO authenticated, service_role;
