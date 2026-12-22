-- CenPaya agreed commercial rules: seller-paid escrow and Premium/referral defaults.
-- This migration changes new transactions only; existing escrow holds are not repriced.
begin;

insert into public.app_settings(key,value,updated_at)
values
  ('fee_pct_non_member','5',now()),
  ('fee_pct_member','2',now()),
  ('membership_fee','6000',now()),
  ('subscription_fee','6000',now()),
  ('referral_l1_points','500',now())
on conflict(key) do update set value=excluded.value,updated_at=now();

update public.membership_plans
set price_amount=6000, currency_code='XAF', updated_at=now()
where code='membership_yearly';

create or replace function public.cenpaya_product_order_fee()
returns trigger language plpgsql security definer set search_path=public as $function$
begin
  select f.calculated_fee_pct,f.calculated_fee_fixed,f.calculated_platform_fee
    into new.fee_pct,new.fee_fixed,new.platform_fee
  from public.cenpaya_calculate_platform_fee(new.seller_id::text,new.amount::bigint) f;
  -- Buyer funds only the listed principal. The platform fee is deducted from seller payout.
  new.total_amount:=new.amount;
  return new;
end;
$function$;

create or replace function public.hold_escrow_on_order_insert()
returns trigger language plpgsql security definer set search_path=public as $function$
declare v_buyer public.wallets%rowtype; v_total bigint;
begin
  if new.buyer_id=new.seller_id then raise exception 'buyer=seller'; end if;
  new.total_amount:=new.amount;
  v_total:=new.total_amount;
  select * into v_buyer from public.wallets where user_id=new.buyer_id for update;
  if v_buyer.user_id is null then raise exception 'no wallet'; end if;
  if v_buyer.available_funds<v_total then raise exception 'insufficient funds'; end if;
  update public.wallets set available_funds=available_funds-v_total,updated_at=now()
    where user_id=new.buyer_id;
  insert into public.wallet_historical_ledger
    (user_id,currency_code,entry_type,amount_mutated,running_balance_snapshot,associated_reference_id)
  values(new.buyer_id,coalesce(new.currency_code,'XAF'),'ESCROW_HOLD',-v_total,
    v_buyer.available_funds-v_total,new.id);
  return new;
end;
$function$;

create or replace function public.release_order_escrow(p_order_id uuid)
returns void language plpgsql set search_path=public,extensions,pg_temp as $function$
declare v_order public.orders%rowtype; v_after bigint; v_net bigint;
begin
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.escrow_status<>'hold' then raise exception 'Order is not in hold status'; end if;
  if v_order.dispute_hold then raise exception 'Order has an open dispute'; end if;
  v_net:=greatest(v_order.amount-coalesce(v_order.platform_fee,0),0);
  update public.wallets set available_funds=available_funds+v_net,updated_at=now()
    where user_id=v_order.seller_id returning available_funds into v_after;
  if not found then raise exception 'Seller wallet not found'; end if;
  update public.orders set escrow_status='released',updated_at=now() where id=p_order_id;
  insert into public.wallet_historical_ledger
    (user_id,currency_code,entry_type,amount_mutated,running_balance_snapshot,associated_reference_id,description)
  values(v_order.seller_id,coalesce(v_order.currency_code,'XAF'),'ESCROW_PAYOUT',v_net,v_after,p_order_id,
    'Seller payout after CenPaya escrow fee');
  if coalesce(v_order.platform_fee,0)>0 then
    insert into public.system_gains(source_type,source_id,amount_earned)
    values('order',p_order_id,v_order.platform_fee)
    on conflict(source_type,source_id) do nothing;
  end if;
end;
$function$;

commit;
