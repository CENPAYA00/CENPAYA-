CREATE OR REPLACE FUNCTION public._cenpaya_momo_membership_options_internal(p_user_id uuid, p_environment text, p_supported text[], p_plan_code text)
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


revoke all on function public._cenpaya_momo_membership_options_internal(uuid,text,text[],text) from public,anon,authenticated;
revoke all on function public._cenpaya_momo_membership_start_internal(uuid,text,text,text,text,text) from public,anon,authenticated;
revoke all on function public.cenpaya_activate_membership(uuid,text,text) from public,anon;
revoke all on function public.cenpaya_momo_membership_options(uuid,text,text[],text) from public,anon;
revoke all on function public.cenpaya_momo_membership_start(uuid,text,text,text,text,text) from public,anon;
grant execute on function public.cenpaya_activate_membership(uuid,text,text) to authenticated,service_role;
grant execute on function public.cenpaya_momo_membership_options(uuid,text,text[],text) to authenticated,service_role;
grant execute on function public.cenpaya_momo_membership_start(uuid,text,text,text,text,text) to authenticated,service_role;
