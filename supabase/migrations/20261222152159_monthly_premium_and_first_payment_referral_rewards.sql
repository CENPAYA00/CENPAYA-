-- Monthly Premium plan and first-paid-subscription referral reward rules.\ninsert into public.membership_plans(code,name,tier,price_amount,currency_code,duration_days,is_active) values ('membership_monthly','CenPaya Premium Monthly','premium',1000,'XAF',30,true) on conflict(code) do update set name=excluded.name,tier=excluded.tier,price_amount=excluded.price_amount,currency_code=excluded.currency_code,duration_days=excluded.duration_days,is_active=true,updated_at=now();\nupdate public.country_price_overrides set amount=6000,currency_code='XAF' where country_iso='CM' and price_key='membership_yearly' and is_active;\nCREATE OR REPLACE FUNCTION public.cenpaya_activate_membership(p_user_id uuid, p_idempotency_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null and not coalesce(public.is_payment_worker(),false) then raise exception 'not authenticated'; end if;
 if auth.uid() is distinct from p_user_id and not coalesce(public.is_payment_worker(),false) then raise exception 'forbidden'; end if;
 return public.cenpaya_activate_membership_impl(p_user_id,p_idempotency_key);
end;$function$


CREATE OR REPLACE FUNCTION public.cenpaya_activate_membership(p_user_id uuid, p_idempotency_key text, p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null and not coalesce(public.is_payment_worker(),false) then raise exception 'not authenticated'; end if;
 if auth.uid() is distinct from p_user_id and not coalesce(public.is_payment_worker(),false) then raise exception 'forbidden'; end if;
 return public.cenpaya_activate_membership_impl(p_user_id,p_idempotency_key,p_plan_code);
end;$function$


CREATE OR REPLACE FUNCTION public.cenpaya_activate_membership_impl(p_user_id uuid, p_idempotency_key text, p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_plan public.membership_plans%rowtype; v_pay public.subscription_payments%rowtype; v_cur public.user_memberships%rowtype;
 v_wallet public.wallets%rowtype; v_after bigint; v_ledger uuid; v_mem uuid; v_pid uuid:=gen_random_uuid();
 v_start timestamptz:=now(); v_end timestamptz; v_event text; v_has_cur boolean:=false; v_country text;
begin
 if p_idempotency_key is null or length(p_idempotency_key)<8 then return jsonb_build_object('ok',false,'error','idempotency key required'); end if;
 if p_plan_code not in ('membership_monthly','membership_yearly') then return jsonb_build_object('ok',false,'error','invalid membership plan'); end if;
 select * into v_pay from public.subscription_payments where idempotency_key=p_idempotency_key;
 if found then
  if v_pay.user_id<>p_user_id then return jsonb_build_object('ok',false,'error','idempotency key already used'); end if;
  if v_pay.plan_id is distinct from (select id from public.membership_plans where code=p_plan_code) then return jsonb_build_object('ok',false,'error','idempotency key belongs to another plan'); end if;
  select expires_at into v_end from public.user_memberships where id=v_pay.membership_id;
  return jsonb_build_object('ok',v_pay.status='succeeded','already_processed',true,'expires_at',v_end);
 end if;
 if not exists(select 1 from public.users where id=p_user_id) then return jsonb_build_object('ok',false,'error','user not found'); end if;
 select * into v_plan from public.membership_plans where code=p_plan_code and is_active;
 if not found then return jsonb_build_object('ok',false,'error','membership plan unavailable'); end if;
 select coalesce(country_iso,'CM') into v_country from public.users where id=p_user_id;
 v_plan.price_amount:=coalesce((select p.amount from public.country_price_overrides p where p.country_iso=v_country and p.price_key=v_plan.code and p.is_active),v_plan.price_amount);
 v_plan.currency_code:=coalesce((select p.currency_code from public.country_price_overrides p where p.country_iso=v_country and p.price_key=v_plan.code and p.is_active),v_plan.currency_code);
 select * into v_cur from public.user_memberships where user_id=p_user_id and status='active'
  and (expires_at is null or expires_at>now()) order by expires_at desc nulls first limit 1 for update;
 v_has_cur:=found;
 if v_has_cur and v_cur.expires_at is null then return jsonb_build_object('ok',false,'error','account already has a non-expiring membership'); end if;
 select * into v_wallet from public.wallets where user_id=p_user_id for update;
 if not found then return jsonb_build_object('ok',false,'error','wallet not found'); end if;
 if v_wallet.available_funds<v_plan.price_amount then return jsonb_build_object('ok',false,'error','insufficient funds','price',v_plan.price_amount); end if;
 update public.wallets set available_funds=available_funds-v_plan.price_amount,updated_at=now()
  where user_id=p_user_id returning available_funds into v_after;
 insert into public.wallet_historical_ledger(user_id,currency_code,entry_type,amount_mutated,running_balance_snapshot,associated_reference_id,description)
 values(p_user_id,v_plan.currency_code,'PREMIUM_SUBSCRIBE',-v_plan.price_amount,v_after,v_pid,'CenPaya membership ('||p_plan_code||')')
 returning id into v_ledger;
 if v_has_cur then
  v_end:=case when p_plan_code='membership_monthly' then v_cur.expires_at+interval '1 month'
              else v_cur.expires_at+interval '12 months' end;
  update public.user_memberships set expires_at=v_end,plan_id=v_plan.id,updated_at=now() where id=v_cur.id;
  v_mem:=v_cur.id; v_event:='renewed';
 else
  v_end:=case when p_plan_code='membership_monthly' then v_start+interval '1 month'
              else v_start+interval '12 months' end;
  insert into public.user_memberships(user_id,plan_id,tier,status,starts_at,expires_at)
   values(p_user_id,v_plan.id,v_plan.tier,'active',v_start,v_end) returning id into v_mem;
  v_event:='purchased';
 end if;
 insert into public.subscription_payments(id,user_id,membership_id,plan_id,amount,currency_code,status,transaction_id,idempotency_key)
 values(v_pid,p_user_id,v_mem,v_plan.id,v_plan.price_amount,v_plan.currency_code,'succeeded',v_ledger,p_idempotency_key);
 insert into public.system_gains(source_type,source_id,amount_earned,currency_code)
 values('subscription_fee',v_pid,v_plan.price_amount,v_plan.currency_code);
 insert into public.subscription_events(user_id,membership_id,event_type,payload)
 values(p_user_id,v_mem,v_event,jsonb_build_object('amount',v_plan.price_amount,'plan_code',p_plan_code,'expires_at',v_end,'transaction_id',v_ledger,'payment_id',v_pid));
 perform public.pay_referral_bonus_for_subscription(p_user_id,p_plan_code,v_pid);
 return jsonb_build_object('ok',true,'event',v_event,'plan_code',p_plan_code,'expires_at',v_end,'transaction_id',v_ledger);
end;$function$


CREATE OR REPLACE FUNCTION public.pay_referral_bonus_for_subscription(p_referred_user_id uuid, p_plan_code text, p_payment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.referrals%rowtype; v_amount bigint; v_after bigint; v_tx uuid;
begin
 if p_plan_code not in ('membership_monthly','membership_yearly') then return jsonb_build_object('ok',false,'error','invalid plan'); end if;
 if not exists(select 1 from public.subscription_payments sp where sp.id=p_payment_id and sp.user_id=p_referred_user_id
   and sp.status='succeeded' and sp.plan_id=(select id from public.membership_plans where code=p_plan_code)) then
  return jsonb_build_object('ok',false,'error','confirmed subscription payment required');
 end if;
 if exists(select 1 from public.subscription_payments sp where sp.user_id=p_referred_user_id and sp.status='succeeded'
   and sp.id<>p_payment_id and (sp.created_at,sp.id)<=(select created_at,id from public.subscription_payments where id=p_payment_id)) then
  return jsonb_build_object('ok',true,'paid',false,'reason','not first successful subscription');
 end if;
 select * into r from public.referrals where referred_id=p_referred_user_id for update;
 if not found or r.bonus_paid or r.referrer_id=p_referred_user_id then
  return jsonb_build_object('ok',true,'paid',false,'reason','no eligible referral');
 end if;
 v_amount:=case when p_plan_code='membership_monthly' then 500 else 1000 end;
 update public.wallets set referral_earnings_available=referral_earnings_available+v_amount,updated_at=now()
  where user_id=r.referrer_id returning referral_earnings_available into v_after;
 if not found then raise exception 'Referrer wallet not found'; end if;
 insert into public.wallet_historical_ledger(user_id,currency_code,entry_type,amount_mutated,running_balance_snapshot,associated_reference_id,description)
 values(r.referrer_id,'XAF','REFERRAL_CREDIT',v_amount,v_after,r.id,
  case when p_plan_code='membership_monthly' then 'First monthly Premium referral reward' else 'First yearly Premium referral reward' end)
 returning id into v_tx;
 update public.referrals set status='unlocked',points=v_amount,paid_points=v_amount,locked_points=0,
  bonus_paid=true,bonus_paid_at=now(),transaction_id=v_tx,referred_subscribed_at=coalesce(referred_subscribed_at,now())
 where id=r.id;
 return jsonb_build_object('ok',true,'paid',true,'amount',v_amount,'plan_code',p_plan_code,'transaction_id',v_tx);
end;$function$


CREATE OR REPLACE FUNCTION public.trg_pay_referral_on_membership()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin return new; end;$function$


revoke all on function public.pay_referral_bonus_for_subscription(uuid,text,uuid) from public,anon,authenticated;
revoke all on function public.cenpaya_activate_membership_impl(uuid,text,text) from public,anon,authenticated;
revoke all on function public.cenpaya_activate_membership(uuid,text,text) from public,anon;
grant execute on function public.cenpaya_activate_membership(uuid,text,text) to authenticated,service_role;
