-- Reproducible source for the live monthly/yearly Premium and first-payment referral logic.\ninsert into public.membership_plans(code,name,tier,price_amount,currency_code,duration_days,is_active) values ('membership_monthly','CenPaya Premium Monthly','premium',1000,'XAF',30,true) on conflict(code) do update set name=excluded.name,tier=excluded.tier,price_amount=excluded.price_amount,currency_code=excluded.currency_code,duration_days=excluded.duration_days,is_active=true,updated_at=now();\nCREATE OR REPLACE FUNCTION public._cenpaya_momo_membership_options_internal(p_user_id uuid, p_environment text, p_supported text[], p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_country text; v_plan public.membership_plans%rowtype; v_opts jsonb;
begin
 select coalesce(country_iso,'CM') into v_country from public.users where id=p_user_id;
 if not found then return jsonb_build_object('ok',false,'error','user not found'); end if;
 select * into v_plan from public.membership_plans where code=p_plan_code and is_active;
 if not found then return jsonb_build_object('ok',false,'error','membership plan unavailable'); end if;
 v_plan.price_amount:=coalesce((select p.amount from public.country_price_overrides p where p.country_iso=v_country and p.price_key=v_plan.code and p.is_active),v_plan.price_amount);
 v_plan.currency_code:=coalesce((select p.currency_code from public.country_price_overrides p where p.country_iso=v_country and p.price_key=v_plan.code and p.is_active),v_plan.currency_code);
 select coalesce(jsonb_agg(to_jsonb(o) order by o.priority,o.provider,o.payment_method),'[]'::jsonb) into v_opts
 from (
  select g.provider,g.payment_method,g.priority,g.gross_amount,g.gross_amount-v_plan.price_amount as gateway_fee
  from (
   select sp.provider_name as provider,af.payment_method,sp.priority,
    case when sp.provider_name='CINETPAY'
     then (ceil(ceil((v_plan.price_amount+af.fee_fixed)/(1-af.fee_pct/100.0))/5.0)*5)::bigint
     else ceil((v_plan.price_amount+af.fee_fixed)/(1-af.fee_pct/100.0))::bigint end as gross_amount
   from public.system_providers sp join public.aggregator_fees af on af.provider_name=sp.provider_name
   where sp.provider_type='PAYMENT_GATEWAY' and sp.is_active
    and (sp.supported_countries is null or v_country=any(sp.supported_countries))
    and af.country_iso=v_country and af.action='topup' and af.is_active
    and (p_supported is null or sp.provider_name=any(p_supported) or sp.provider_name not in ('FAPSHI','CAMPAY'))
    and exists(select 1 from public.platform_api_vault v where v.provider_id=sp.id and v.environment=p_environment)
    and (sp.provider_name in ('FAPSHI','CAMPAY') or exists(select 1 from public.platform_payment_adapter_configs c where c.provider_id=sp.id))
  ) g
 ) o;
 return jsonb_build_object('ok',true,'plan_code',p_plan_code,'plan_price',v_plan.price_amount,'currency',v_plan.currency_code,'country',v_country,'options',v_opts);
end;$function$


CREATE OR REPLACE FUNCTION public._cenpaya_momo_membership_start_internal(p_user_id uuid, p_idempotency_key text, p_provider text, p_payment_method text, p_phone text, p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user record; v_plan public.membership_plans%rowtype; v_fee public.aggregator_fees%rowtype;
 v_row public.membership_momo_payments%rowtype; v_country text; v_gross bigint; v_open int;
begin
 if p_idempotency_key is null or length(p_idempotency_key)<8 then return jsonb_build_object('ok',false,'error','idempotency key required'); end if;
 select * into v_row from public.membership_momo_payments where idempotency_key=p_idempotency_key;
 if found then
  if v_row.user_id<>p_user_id then return jsonb_build_object('ok',false,'error','idempotency key already used'); end if;
  if v_row.plan_code<>p_plan_code then return jsonb_build_object('ok',false,'error','idempotency key belongs to another plan'); end if;
  return jsonb_build_object('ok',true,'existing',true,'payment_id',v_row.id,'status',v_row.status,'gross_amount',v_row.gross_amount,'gateway_fee',v_row.gateway_fee,'plan_price',v_row.plan_price,'currency',v_row.currency_code,'provider_reference',v_row.provider_reference);
 end if;
 select id,country_iso,coalesce(banned,false) as banned,coalesce(is_deactivated,false) as deactivated
 into v_user from public.users where id=p_user_id;
 if not found then return jsonb_build_object('ok',false,'error','user not found'); end if;
 if v_user.banned or v_user.deactivated then return jsonb_build_object('ok',false,'error','account cannot pay'); end if;
 if p_plan_code not in ('membership_monthly','membership_yearly') then return jsonb_build_object('ok',false,'error','invalid membership plan'); end if;
 if exists(select 1 from public.user_memberships where user_id=p_user_id and status='active' and expires_at is null) then
  return jsonb_build_object('ok',false,'error','account already has a non-expiring membership'); end if;
 select * into v_plan from public.membership_plans where code=p_plan_code and is_active;
 if not found then return jsonb_build_object('ok',false,'error','membership plan unavailable'); end if;
 v_country:=coalesce(v_user.country_iso,'CM');
 v_plan.price_amount:=coalesce((select p.amount from public.country_price_overrides p where p.country_iso=v_country and p.price_key=v_plan.code and p.is_active),v_plan.price_amount);
 v_plan.currency_code:=coalesce((select p.currency_code from public.country_price_overrides p where p.country_iso=v_country and p.price_key=v_plan.code and p.is_active),v_plan.currency_code);
 select * into v_fee from public.aggregator_fees where provider_name=upper(p_provider) and country_iso=v_country
  and payment_method=p_payment_method and action='topup' and is_active limit 1;
 if not found then return jsonb_build_object('ok',false,'error','this mobile money option is not available in your country yet'); end if;
 select count(*) into v_open from public.membership_momo_payments where user_id=p_user_id
  and status in ('created','pending') and created_at>now()-interval '10 minutes';
 if v_open>=3 then return jsonb_build_object('ok',false,'error','too many pending payments, wait a few minutes'); end if;
 v_gross:=ceil((v_plan.price_amount+v_fee.fee_fixed)/(1-v_fee.fee_pct/100.0))::bigint;
 if upper(p_provider)='CINETPAY' then v_gross:=(ceil(v_gross/5.0)*5)::bigint; end if;
 if v_fee.min_amount is not null and v_gross<v_fee.min_amount then return jsonb_build_object('ok',false,'error','amount below gateway minimum'); end if;
 if v_fee.max_amount is not null and v_gross>v_fee.max_amount then return jsonb_build_object('ok',false,'error','amount above gateway maximum'); end if;
 insert into public.membership_momo_payments(user_id,plan_code,plan_price,gross_amount,gateway_fee,currency_code,provider,payment_method,phone,idempotency_key)
 values(p_user_id,v_plan.code,v_plan.price_amount,v_gross,v_gross-v_plan.price_amount,v_plan.currency_code,upper(p_provider),p_payment_method,p_phone,p_idempotency_key)
 returning * into v_row;
 return jsonb_build_object('ok',true,'existing',false,'payment_id',v_row.id,'status',v_row.status,
  'gross_amount',v_row.gross_amount,'gateway_fee',v_row.gateway_fee,'plan_price',v_row.plan_price,'currency',v_row.currency_code);
exception when unique_violation then
 select * into v_row from public.membership_momo_payments where idempotency_key=p_idempotency_key;
 return jsonb_build_object('ok',true,'existing',true,'payment_id',v_row.id,'status',v_row.status,
  'gross_amount',v_row.gross_amount,'gateway_fee',v_row.gateway_fee,'plan_price',v_row.plan_price,'currency',v_row.currency_code,'provider_reference',v_row.provider_reference);
end;$function$


CREATE OR REPLACE FUNCTION public.cenpaya_activate_membership(p_user_id uuid, p_idempotency_key text, p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is not null and auth.uid()<>p_user_id and not coalesce(public.is_payment_worker(),false) then raise exception 'forbidden'; end if;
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


CREATE OR REPLACE FUNCTION public.cenpaya_momo_membership_confirm(p_payment_id uuid, p_provider_reference text, p_success boolean, p_paid_amount numeric, p_currency text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.membership_momo_payments%rowtype; v_credit bigint; v_topup uuid; v_act jsonb; v_ref text;
begin
 select * into r from public.membership_momo_payments where id=p_payment_id for update;
 if not found then return jsonb_build_object('ok',false,'error','payment not found'); end if;
 if r.status in ('succeeded','needs_review') then return jsonb_build_object('ok',r.status='succeeded','already_processed',true,'status',r.status); end if;
 v_ref:=coalesce(r.provider_reference,p_provider_reference);
 if v_ref is null then return jsonb_build_object('ok',false,'error','provider reference required'); end if;
 if r.provider_reference is not null and p_provider_reference is not null and r.provider_reference<>p_provider_reference then
  update public.membership_momo_payments set status='needs_review',failure_reason='reference mismatch',updated_at=now() where id=r.id;
  return jsonb_build_object('ok',false,'status','needs_review','error','reference mismatch');
 end if;
 if not p_success then
  if r.status in ('created','pending','expired') then update public.membership_momo_payments
   set status='failed',failure_reason=left(coalesce(p_reason,'payment failed'),200),provider_reference=coalesce(provider_reference,v_ref),completed_at=now(),updated_at=now()
   where id=r.id; end if;
  return jsonb_build_object('ok',false,'status','failed','error',coalesce(p_reason,'payment failed'));
 end if;
 if r.status='failed' and r.failure_reason is distinct from 'initiation_uncertain' then
  update public.membership_momo_payments set status='needs_review',failure_reason='success reported after failure',updated_at=now() where id=r.id;
  return jsonb_build_object('ok',false,'status','needs_review','error','success reported after failure');
 end if;
 if p_currency is distinct from r.currency_code or p_paid_amount is null or p_paid_amount<r.plan_price then
  update public.membership_momo_payments set status='needs_review',failure_reason='paid amount or currency mismatch',
   provider_reference=coalesce(provider_reference,v_ref),updated_at=now() where id=r.id;
  return jsonb_build_object('ok',false,'status','needs_review','error','paid amount or currency mismatch');
 end if;
 v_credit:=r.plan_price+greatest(floor(p_paid_amount)::bigint-r.gross_amount,0);
 insert into public.wallet_topups(user_id,provider,transaction_id,amount,currency_code,status)
 values(r.user_id,r.provider,v_ref,v_credit,r.currency_code,'pending') returning id into v_topup;
 perform public.credit_wallet_topup(v_topup);
 v_act:=public.cenpaya_activate_membership(r.user_id,'momo:'||r.id::text,r.plan_code);
 update public.membership_momo_payments set status='succeeded',provider_reference=v_ref,topup_id=v_topup,
  activation_error=case when coalesce((v_act->>'ok')::boolean,false) then null else left(v_act->>'error',200) end,
  failure_reason=null,completed_at=now(),updated_at=now() where id=r.id;
 return jsonb_build_object('ok',true,'status','succeeded','credited',v_credit,'activation',v_act);
end;$function$


CREATE OR REPLACE FUNCTION public.cenpaya_momo_membership_options(p_user_id uuid, p_environment text, p_supported text[], p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or auth.uid() is distinct from p_user_id then raise exception 'not authorized'; end if;
 if p_plan_code not in ('membership_monthly','membership_yearly') then return jsonb_build_object('ok',false,'error','invalid membership plan'); end if;
 return public._cenpaya_momo_membership_options_internal(p_user_id,p_environment,p_supported,p_plan_code);
end;$function$


CREATE OR REPLACE FUNCTION public.cenpaya_momo_membership_start(p_user_id uuid, p_idempotency_key text, p_provider text, p_payment_method text, p_phone text, p_plan_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or auth.uid() is distinct from p_user_id then raise exception 'not authorized'; end if;
 return public._cenpaya_momo_membership_start_internal(p_user_id,p_idempotency_key,p_provider,p_payment_method,p_phone,p_plan_code);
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
