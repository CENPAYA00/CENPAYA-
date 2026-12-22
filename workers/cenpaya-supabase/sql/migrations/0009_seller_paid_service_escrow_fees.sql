-- Seller-paid escrow fee for freelance service orders.
-- Buyers fund principal only. Fees are deducted proportionally from seller milestone payouts.
create or replace function public.create_service_order(
 p_seller_id uuid,p_service_id uuid,p_package_id uuid,p_amount bigint,
 p_requirements text,p_due_at timestamptz,p_milestones jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare
 v_buyer uuid:=auth.uid(); v_fee record; v_order public.service_orders%rowtype;
 v_wallet public.wallets%rowtype; v_total bigint; v_sum bigint; v_item jsonb;
 v_seq integer:=0; v_ms jsonb:=coalesce(p_milestones,'[]'::jsonb);
begin
 if v_buyer is null then return jsonb_build_object('ok',false,'error','not authenticated'); end if;
 if p_seller_id is null or p_seller_id=v_buyer or p_amount is null or p_amount<=0
  or p_due_at is null or p_due_at<=now() or p_requirements is null or length(trim(p_requirements))<5
  or jsonb_typeof(v_ms)<>'array' or jsonb_array_length(v_ms)>20 then
  return jsonb_build_object('ok',false,'error','invalid service order details'); end if;
 if not exists(select 1 from public.account_controls where user_id=p_seller_id and not is_banned and not is_deactivated) then
  return jsonb_build_object('ok',false,'error','seller account unavailable'); end if;
 if jsonb_array_length(v_ms)=0 then
  v_ms:=jsonb_build_array(jsonb_build_object('title','Project delivery','amount',p_amount,'due_at',p_due_at)); end if;
 select sum((x->>'amount')::bigint) into v_sum from jsonb_array_elements(v_ms) x;
 if v_sum is distinct from p_amount then return jsonb_build_object('ok',false,'error','milestone amounts must add up to service amount'); end if;
 if exists(select 1 from jsonb_array_elements(v_ms) x where coalesce(length(trim(x->>'title')),0)<2
  or coalesce((x->>'amount')::bigint,0)<=0 or coalesce((x->>'due_at')::timestamptz,p_due_at)>p_due_at) then
  return jsonb_build_object('ok',false,'error','invalid milestone'); end if;
 select * into v_fee from public.cenpaya_calculate_platform_fee(p_seller_id::text,p_amount);
 -- Buyer escrow is the agreed service price only; seller fee is withheld on payout.
 v_total:=p_amount;
 select * into v_wallet from public.wallets where user_id=v_buyer for update;
 if v_wallet.user_id is null or v_wallet.available_funds<v_total then
  return jsonb_build_object('ok',false,'error','insufficient wallet funds'); end if;
 insert into public.service_orders(service_id,package_id,buyer_id,seller_id,amount,fee_pct,fee_fixed,
  platform_fee,total_amount,currency_code,requirements,escrow_status,proposed_delivery_at)
 values(p_service_id,p_package_id,v_buyer,p_seller_id,p_amount,v_fee.calculated_fee_pct,
  v_fee.calculated_fee_fixed,v_fee.calculated_platform_fee,v_total,
  coalesce((select c.currency_code from public.regional_market_configurations c join public.account_controls a
    on a.country_iso=c.country_iso where a.user_id=v_buyer and c.is_operational limit 1),'XAF'),
  trim(p_requirements),'awaiting_acceptance',p_due_at) returning * into v_order;
 update public.wallets set available_funds=available_funds-v_total,updated_at=now() where user_id=v_buyer;
 insert into public.wallet_historical_ledger(user_id,currency_code,entry_type,amount_mutated,
  running_balance_snapshot,associated_reference_id,description)
 values(v_buyer,v_order.currency_code,'ESCROW_HOLD',-v_total,v_wallet.available_funds-v_total,
  v_order.id,'Freelance service escrow principal');
 for v_item in select value from jsonb_array_elements(v_ms) loop
  v_seq:=v_seq+1;
  insert into public.service_order_milestones(service_order_id,title,description,amount,sequence_no,due_at)
  values(v_order.id,trim(v_item->>'title'),nullif(v_item->>'description',''),
   (v_item->>'amount')::bigint,v_seq,coalesce((v_item->>'due_at')::timestamptz,p_due_at));
 end loop;
 return jsonb_build_object('ok',true,'id',v_order.id,'amount',p_amount,
  'platform_fee',v_order.platform_fee,'total_amount',v_total,'currency_code',v_order.currency_code);
end $$;

create or replace function public.approve_service_milestone(p_order_id uuid,p_milestone_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v public.service_orders%rowtype; m public.service_order_milestones%rowtype;
 v_after bigint; v_fee bigint; v_seller_net bigint;
begin
 select * into v from public.service_orders where id=p_order_id for update;
 if not found or auth.uid() is distinct from v.buyer_id then return jsonb_build_object('ok',false,'error','buyer only'); end if;
 select * into m from public.service_order_milestones where id=p_milestone_id and service_order_id=p_order_id for update;
 if not found or m.status<>'submitted' or v.dispute_hold then return jsonb_build_object('ok',false,'error','milestone not awaiting acceptance'); end if;
 if m.amount>v.amount-v.released_amount-v.refunded_amount then return jsonb_build_object('ok',false,'error','milestone exceeds remaining escrow'); end if;
 if v.released_amount+m.amount=v.amount then v_fee:=v.platform_fee-v.fee_earned;
 else v_fee:=least(v.platform_fee-v.fee_earned,round(v.platform_fee*m.amount::numeric/v.amount)::bigint); end if;
 v_seller_net:=greatest(m.amount-v_fee,0);
 update public.wallets set available_funds=available_funds+v_seller_net,updated_at=now()
  where user_id=v.seller_id returning available_funds into v_after;
 if not found then return jsonb_build_object('ok',false,'error','seller wallet missing'); end if;
 update public.service_orders set released_amount=released_amount+m.amount,fee_earned=fee_earned+v_fee,
  escrow_status=case when released_amount+m.amount=amount then 'released' else 'in_progress' end,
  buyer_confirmed_received=(released_amount+m.amount=amount),
  buyer_confirmed_received_at=case when released_amount+m.amount=amount then now() else buyer_confirmed_received_at end,
  updated_at=now() where id=v.id;
 update public.service_order_milestones set status='released',accepted_at=now(),released_at=now(),
  fee_allocated=v_fee,updated_at=now() where id=m.id;
 insert into public.wallet_historical_ledger(user_id,currency_code,entry_type,amount_mutated,
  running_balance_snapshot,associated_reference_id,description)
 values(v.seller_id,v.currency_code,'ESCROW_PAYOUT',v_seller_net,v_after,v.id,
  'Freelance milestone payout after CenPaya escrow fee');
 if v_fee>0 then
  insert into public.system_gains(source_type,source_id,amount_earned,currency_code)
  values('service_order',v.id,v_fee,v.currency_code)
  on conflict(source_type,source_id) do update
   set amount_earned=public.system_gains.amount_earned+excluded.amount_earned;
 end if;
 return jsonb_build_object('ok',true,'released_amount',m.amount,
  'seller_net_payout',v_seller_net,'platform_fee_recognized',v_fee);
end $$;

create or replace function public.refund_service_order(p_order_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v public.service_orders%rowtype; v_refund bigint; v_after bigint;
begin
 select * into v from public.service_orders where id=p_order_id for update;
 if not found then return jsonb_build_object('ok',false,'error','order not found'); end if;
 if v.escrow_status in ('released','refunded','cancelled') then return jsonb_build_object('ok',false,'error','order closed'); end if;
 -- Only the buyer's still-unreleased principal is refundable; no unearned fee was collected.
 v_refund:=v.amount-v.released_amount-v.refunded_amount;
 if v_refund<0 then raise exception 'invalid refund'; end if;
 if v_refund>0 then
  update public.wallets set available_funds=available_funds+v_refund,updated_at=now()
   where user_id=v.buyer_id returning available_funds into v_after;
  if not found then raise exception 'buyer wallet missing'; end if;
  insert into public.wallet_historical_ledger(user_id,currency_code,entry_type,amount_mutated,
   running_balance_snapshot,associated_reference_id,description)
  values(v.buyer_id,v.currency_code,'REVERSAL',v_refund,v_after,v.id,coalesce(p_reason,'Service escrow refund'));
 end if;
 update public.service_orders set refunded_amount=refunded_amount+(amount-released_amount-refunded_amount),
  escrow_status=case when released_amount>0 then 'deadline_refunded' else 'refunded' end,
  refunded_at=now(),dispute_hold=false,updated_at=now() where id=v.id;
 update public.service_order_milestones set status='refunded',refunded_at=now(),updated_at=now()
  where service_order_id=v.id and status not in ('released','refunded');
 return jsonb_build_object('ok',true,'refunded',v_refund);
end $$;
