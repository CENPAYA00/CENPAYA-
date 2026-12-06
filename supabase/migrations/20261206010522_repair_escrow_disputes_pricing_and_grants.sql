-- Repair escrow dispute ordering, settlement authorization, listing-price integrity,
-- and direct client table privileges. No existing balances or orders are modified.

CREATE OR REPLACE FUNCTION public.cenpaya_validate_dispute()
RETURNS trigger LANGUAGE plpgsql
SET search_path TO 'public','extensions','pg_temp'
AS $function$
DECLARE v_buyer uuid; v_seller uuid; v_status text; v_dispute_hold boolean;
BEGIN
  IF NEW.status IN ('open','under_review','escalated') THEN
    IF NEW.order_type='product' THEN
      SELECT buyer_id,seller_id,escrow_status,dispute_hold INTO v_buyer,v_seller,v_status,v_dispute_hold
      FROM public.orders WHERE id=NEW.order_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Order for dispute does not exist'; END IF;
      IF v_status NOT IN ('hold','disputed') OR (v_status='disputed' AND NOT coalesce(v_dispute_hold,false)) THEN
        RAISE EXCEPTION 'A product dispute requires escrow on hold or an existing dispute hold';
      END IF;
    ELSIF NEW.order_type='service' THEN
      SELECT buyer_id,seller_id,escrow_status,dispute_hold INTO v_buyer,v_seller,v_status,v_dispute_hold
      FROM public.service_orders WHERE id=NEW.order_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Service order for dispute does not exist'; END IF;
      IF v_status IN ('released','refunded','cancelled','deadline_refunded')
         OR (v_status='disputed' AND NOT coalesce(v_dispute_hold,false)) THEN
        RAISE EXCEPTION 'A dispute cannot be opened on a closed service order';
      END IF;
    ELSE RAISE EXCEPTION 'Invalid dispute order type';
    END IF;
    IF NEW.raised_by IS DISTINCT FROM v_buyer AND NEW.raised_by IS DISTINCT FROM v_seller THEN
      RAISE EXCEPTION 'Only the buyer or seller can raise a dispute';
    END IF;
  END IF;
  IF TG_OP='UPDATE' AND NEW.status IN ('resolved','closed') AND OLD.status NOT IN ('resolved','closed') THEN
    NEW.resolved_at:=COALESCE(NEW.resolved_at,NOW());
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.open_product_dispute(p_order_id uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v public.orders%rowtype; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('ok',false,'error','not authenticated'); END IF;
  IF p_reason IS NULL OR length(trim(p_reason))<10 THEN RETURN jsonb_build_object('ok',false,'error','reason must be at least 10 characters'); END IF;
  SELECT * INTO v FROM public.orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND OR auth.uid() NOT IN (v.buyer_id,v.seller_id) THEN RETURN jsonb_build_object('ok',false,'error','not your order'); END IF;
  IF v.escrow_status<>'hold' OR v.dispute_hold THEN RETURN jsonb_build_object('ok',false,'error','order is not available for a new dispute'); END IF;
  IF EXISTS(SELECT 1 FROM public.order_disputes WHERE order_type='product' AND order_id=p_order_id AND status IN ('open','under_review','escalated')) THEN
    RETURN jsonb_build_object('ok',false,'error','an active dispute already exists');
  END IF;
  INSERT INTO public.order_disputes(order_id,order_type,raised_by,reason,status)
  VALUES(p_order_id,'product',auth.uid(),trim(p_reason),'open') RETURNING id INTO v_id;
  UPDATE public.orders SET escrow_status='disputed',dispute_hold=true,updated_at=now()
  WHERE id=p_order_id AND escrow_status='hold';
  IF NOT FOUND THEN RAISE EXCEPTION 'Order state changed while opening dispute'; END IF;
  RETURN jsonb_build_object('ok',true,'dispute_id',v_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.open_service_dispute(p_order_id uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v public.service_orders%rowtype; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('ok',false,'error','not authenticated'); END IF;
  IF p_reason IS NULL OR length(trim(p_reason))<10 THEN RETURN jsonb_build_object('ok',false,'error','reason must be at least 10 characters'); END IF;
  SELECT * INTO v FROM public.service_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND OR auth.uid() NOT IN (v.buyer_id,v.seller_id) THEN RETURN jsonb_build_object('ok',false,'error','not your order'); END IF;
  IF v.escrow_status IN ('released','refunded','cancelled','deadline_refunded','disputed') OR v.dispute_hold THEN
    RETURN jsonb_build_object('ok',false,'error','order is not available for a new dispute');
  END IF;
  IF EXISTS(SELECT 1 FROM public.order_disputes WHERE order_type='service' AND order_id=p_order_id AND status IN ('open','under_review','escalated')) THEN
    RETURN jsonb_build_object('ok',false,'error','an active dispute already exists');
  END IF;
  INSERT INTO public.order_disputes(order_id,order_type,raised_by,reason,status)
  VALUES(p_order_id,'service',auth.uid(),trim(p_reason),'open') RETURNING id INTO v_id;
  UPDATE public.service_orders SET escrow_status='disputed',dispute_hold=true,updated_at=now()
  WHERE id=p_order_id AND escrow_status NOT IN ('released','refunded','cancelled','deadline_refunded');
  IF NOT FOUND THEN RAISE EXCEPTION 'Service order state changed while opening dispute'; END IF;
  RETURN jsonb_build_object('ok',true,'dispute_id',v_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_order_escrow(p_order_id uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO 'public','extensions','pg_temp'
AS $function$
DECLARE v_order public.orders%rowtype; v_after bigint; v_seller_win boolean;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  SELECT EXISTS(SELECT 1 FROM public.order_disputes WHERE order_type='product' AND order_id=p_order_id
    AND status='resolved' AND outcome IN ('seller_wins','release_to_seller')) INTO v_seller_win;
  IF v_order.escrow_status='disputed' AND NOT v_seller_win THEN RAISE EXCEPTION 'A disputed order requires a resolved seller-win ruling'; END IF;
  IF v_order.escrow_status<>'hold' AND NOT (v_order.escrow_status='disputed' AND v_seller_win) THEN
    RAISE EXCEPTION 'Order is not eligible for escrow release';
  END IF;
  IF v_order.dispute_hold AND NOT v_seller_win THEN RAISE EXCEPTION 'Order has an open dispute'; END IF;
  UPDATE public.wallets SET available_funds=available_funds+v_order.amount,updated_at=now()
  WHERE user_id=v_order.seller_id RETURNING available_funds INTO v_after;
  IF NOT FOUND THEN RAISE EXCEPTION 'Seller wallet not found'; END IF;
  UPDATE public.orders SET escrow_status='released',dispute_hold=false,updated_at=now() WHERE id=p_order_id;
  INSERT INTO public.wallet_historical_ledger(user_id,currency_code,entry_type,amount_mutated,running_balance_snapshot,associated_reference_id)
  VALUES(v_order.seller_id,coalesce(v_order.currency_code,'XAF'),'ESCROW_PAYOUT',v_order.amount,v_after,p_order_id);
  IF coalesce(v_order.platform_fee,0)>0 THEN
    INSERT INTO public.system_gains(source_type,source_id,amount_earned)
    VALUES('order',p_order_id,v_order.platform_fee) ON CONFLICT(source_type,source_id) DO NOTHING;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.transition_escrow(p_order_id uuid,p_target_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid:=auth.uid(); v_order public.orders%rowtype; v_count integer; v_dispute_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF p_target_status='released' THEN
    IF v_uid IS DISTINCT FROM v_order.buyer_id AND NOT public.is_support_or_admin() THEN
      RAISE EXCEPTION 'Only the buyer or staff can release escrow' USING errcode='42501';
    END IF;
    PERFORM public.release_order_escrow(p_order_id); RETURN true;
  END IF;
  IF p_target_status='disputed' THEN
    IF v_uid IS DISTINCT FROM v_order.buyer_id AND v_uid IS DISTINCT FROM v_order.seller_id THEN
      RAISE EXCEPTION 'Only the buyer or seller can open a dispute' USING errcode='42501';
    END IF;
    IF v_order.escrow_status<>'hold' OR v_order.dispute_hold THEN RETURN false; END IF;
    IF EXISTS(SELECT 1 FROM public.order_disputes WHERE order_type='product' AND order_id=p_order_id AND status IN ('open','under_review','escalated')) THEN RETURN false; END IF;
    INSERT INTO public.order_disputes(order_id,order_type,raised_by,reason,status)
    VALUES(p_order_id,'product',v_uid,'Dispute opened through escrow transition; further details required.','open')
    RETURNING id INTO v_dispute_id;
    UPDATE public.orders SET escrow_status='disputed',dispute_hold=true,updated_at=now()
    WHERE id=p_order_id AND escrow_status='hold';
    GET DIAGNOSTICS v_count=ROW_COUNT; RETURN v_count=1;
  END IF;
  RAISE EXCEPTION 'Unsupported escrow transition under current financial rules: %',p_target_status;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cenpaya_product_order_fee()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_listing public.listings%rowtype; v_price bigint;
BEGIN
  SELECT * INTO v_listing FROM public.listings WHERE id=NEW.listing_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Listing not found'; END IF;
  IF NEW.seller_id IS DISTINCT FROM v_listing.seller_id THEN RAISE EXCEPTION 'Order seller does not own this listing'; END IF;
  IF NOT coalesce(v_listing.is_active,false) OR v_listing.status IS DISTINCT FROM 'active'
     OR v_listing.sale_state IS DISTINCT FROM 'available' OR v_listing.moderation_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Listing is not available for purchase';
  END IF;
  IF v_listing.price_type IS DISTINCT FROM 'fixed' OR coalesce(v_listing.price_is_range,true)
     OR v_listing.price IS NULL OR v_listing.price<=0 OR v_listing.price<>trunc(v_listing.price) THEN
    RAISE EXCEPTION 'Only listings with a positive fixed price can be purchased';
  END IF;
  IF v_listing.price>9223372036854775807::numeric THEN RAISE EXCEPTION 'Listing price exceeds supported order amount'; END IF;
  v_price:=v_listing.price::bigint;
  IF NEW.amount IS DISTINCT FROM v_price THEN RAISE EXCEPTION 'Order amount must match the listing price'; END IF;
  IF NEW.currency_code IS NOT NULL AND NEW.currency_code IS DISTINCT FROM v_listing.currency_code THEN
    RAISE EXCEPTION 'Order currency must match the listing currency';
  END IF;
  NEW.currency_code:=coalesce(v_listing.currency_code,NEW.currency_code,'XAF');
  SELECT f.calculated_fee_pct,f.calculated_fee_fixed,f.calculated_platform_fee
  INTO NEW.fee_pct,NEW.fee_fixed,NEW.platform_fee
  FROM public.cenpaya_calculate_platform_fee(NEW.seller_id::text,NEW.amount::bigint) f;
  NEW.total_amount:=NEW.amount+coalesce(NEW.platform_fee,0);
  RETURN NEW;
END;
$function$;

CREATE UNIQUE INDEX IF NOT EXISTS order_disputes_one_active_per_order
ON public.order_disputes(order_type,order_id)
WHERE status IN ('open','under_review','escalated');

REVOKE ALL PRIVILEGES ON TABLE public.orders,public.wallets,public.wallet_historical_ledger,
 public.wallet_topups,public.service_orders,public.service_order_milestones,public.order_disputes
FROM PUBLIC,anon,authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE public.orders TO authenticated;
GRANT SELECT,INSERT,UPDATE ON TABLE public.order_disputes TO authenticated;
GRANT SELECT ON TABLE public.wallets,public.wallet_historical_ledger,public.service_orders,public.service_order_milestones TO authenticated;
-- wallet_topups deliberately has no direct anon/authenticated table privileges.
