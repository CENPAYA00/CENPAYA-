-- Staff-initiated escrow disputes must create a real order_disputes case.
-- Preserve the actual staff actor instead of pretending a buyer/seller raised it.

ALTER TABLE public.order_disputes
  ADD COLUMN IF NOT EXISTS raised_by_type text NOT NULL DEFAULT 'party';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.order_disputes'::regclass
      AND conname = 'order_disputes_raised_by_type_check'
  ) THEN
    ALTER TABLE public.order_disputes
      ADD CONSTRAINT order_disputes_raised_by_type_check
      CHECK (raised_by_type IN ('party', 'staff'));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.cenpaya_validate_dispute()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_buyer uuid;
  v_seller uuid;
  v_status text;
  v_dispute_hold boolean;
BEGIN
  IF NEW.status IN ('open', 'under_review', 'escalated') THEN
    IF NEW.order_type = 'product' THEN
      SELECT buyer_id, seller_id, escrow_status, dispute_hold
        INTO v_buyer, v_seller, v_status, v_dispute_hold
      FROM public.orders WHERE id = NEW.order_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Order for dispute does not exist'; END IF;
      IF v_status NOT IN ('hold', 'disputed')
         OR (v_status = 'disputed' AND NOT coalesce(v_dispute_hold, false)) THEN
        RAISE EXCEPTION 'A product dispute requires escrow on hold or an existing dispute hold';
      END IF;
    ELSIF NEW.order_type = 'service' THEN
      SELECT buyer_id, seller_id, escrow_status, dispute_hold
        INTO v_buyer, v_seller, v_status, v_dispute_hold
      FROM public.service_orders WHERE id = NEW.order_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Service order for dispute does not exist'; END IF;
      IF v_status IN ('released', 'refunded', 'cancelled', 'deadline_refunded')
         OR (v_status = 'disputed' AND NOT coalesce(v_dispute_hold, false)) THEN
        RAISE EXCEPTION 'A dispute cannot be opened on a closed service order';
      END IF;
    ELSE
      RAISE EXCEPTION 'Invalid dispute order type';
    END IF;

    IF NEW.raised_by_type = 'staff' THEN
      IF NOT (public.is_super_admin() OR public.is_owner()) THEN
        RAISE EXCEPTION 'Only an owner or super admin can open a staff dispute';
      END IF;
    ELSIF NEW.raised_by_type = 'party' THEN
      IF NEW.raised_by IS DISTINCT FROM v_buyer
         AND NEW.raised_by IS DISTINCT FROM v_seller THEN
        RAISE EXCEPTION 'Only the buyer or seller can raise a party dispute';
      END IF;
    ELSE
      RAISE EXCEPTION 'Invalid dispute raiser type';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.status IN ('resolved', 'closed')
     AND OLD.status NOT IN ('resolved', 'closed') THEN
    NEW.resolved_at := COALESCE(NEW.resolved_at, NOW());
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_escrow_action(
  p_kind text, p_id uuid, p_action text, p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.service_orders%rowtype;
  v_product_status text;
  v_product_dispute_hold boolean;
  v_dispute_id uuid;
  r jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not authenticated');
  END IF;
  IF NOT (public.is_super_admin() OR public.is_owner()) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'staff only');
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) < 10 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'reason required');
  END IF;
  IF p_kind NOT IN ('order', 'service')
     OR p_action NOT IN ('release', 'refund', 'cancel', 'dispute') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid action');
  END IF;

  IF p_kind = 'service' THEN
    SELECT * INTO v_order
    FROM public.service_orders WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'service order not found');
    END IF;

    IF p_action IN ('refund', 'cancel') THEN
      r := public.refund_service_order(p_id, p_reason);
    ELSIF p_action = 'dispute' THEN
      IF v_order.escrow_status IN ('released', 'refunded', 'cancelled', 'deadline_refunded')
         OR (v_order.escrow_status = 'disputed' AND NOT coalesce(v_order.dispute_hold, false)) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'service order is not eligible for a dispute');
      END IF;
      -- A service order may have only one dispute row in its lifetime.
      IF EXISTS (
        SELECT 1 FROM public.order_disputes
        WHERE order_type = 'service' AND order_id = p_id
      ) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'service order already has a dispute record');
      END IF;
      INSERT INTO public.order_disputes
        (order_id, order_type, raised_by, raised_by_type, reason, status)
      VALUES (p_id, 'service', v_uid, 'staff', trim(p_reason), 'open')
      RETURNING id INTO v_dispute_id;

      UPDATE public.service_orders
      SET escrow_status = 'disputed', dispute_hold = true, updated_at = now()
      WHERE id = p_id;
    ELSE
      RETURN jsonb_build_object('ok', false, 'error', 'admin release requires buyer acceptance or expiry of the review period');
    END IF;
  ELSE
    IF p_action IN ('refund', 'cancel') THEN
      r := public.refund_order_escrow(p_id, p_reason);
    ELSIF p_action = 'release' THEN
      UPDATE public.orders
      SET buyer_confirmed_received = true, buyer_confirmed_received_at = now()
      WHERE id = p_id;
      IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'product order not found');
      END IF;
      PERFORM public.release_order_escrow(p_id);
    ELSE
      SELECT escrow_status, dispute_hold
        INTO v_product_status, v_product_dispute_hold
      FROM public.orders WHERE id = p_id FOR UPDATE;
      IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'product order not found');
      END IF;
      IF v_product_status NOT IN ('hold', 'disputed')
         OR (v_product_status = 'disputed' AND NOT coalesce(v_product_dispute_hold, false)) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'product order is not eligible for a dispute');
      END IF;
      IF EXISTS (
        SELECT 1 FROM public.order_disputes
        WHERE order_type = 'product' AND order_id = p_id
          AND status IN ('open', 'under_review', 'escalated')
      ) THEN
        RETURN jsonb_build_object('ok', false, 'error', 'product order already has an active dispute');
      END IF;
      INSERT INTO public.order_disputes
        (order_id, order_type, raised_by, raised_by_type, reason, status)
      VALUES (p_id, 'product', v_uid, 'staff', trim(p_reason), 'open')
      RETURNING id INTO v_dispute_id;

      UPDATE public.orders
      SET escrow_status = 'disputed', dispute_hold = true, updated_at = now()
      WHERE id = p_id;
    END IF;
  END IF;

  INSERT INTO public.admin_audit_log
    (actor_id, action, target_table, target_id, new_value)
  VALUES (
    v_uid, 'escrow_action', p_kind, p_id,
    jsonb_build_object(
      'action', p_action,
      'reason', p_reason,
      'dispute_id', v_dispute_id,
      'raised_by_type', CASE WHEN p_action = 'dispute' THEN 'staff' ELSE NULL END
    )
  );

  RETURN jsonb_build_object('ok', true, 'settlement', r, 'dispute_id', v_dispute_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_escrow_action(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_escrow_action(text, uuid, text, text)
  TO authenticated, service_role;
