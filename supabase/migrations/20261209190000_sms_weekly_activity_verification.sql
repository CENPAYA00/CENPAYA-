-- SMS verification eligibility: paid membership, existing marketplace trust rating,
-- or a full 365-day-old account with activity in every one of its last 52 completed weeks.
-- Meaningful actions are durable user contributions, messages and transactions.
-- No passive logins, page views, reactions, follows, favorites or browsing are counted.

create table if not exists public.sms_meaningful_activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  activity_at timestamptz not null default now(),
  source_table text not null,
  source_id text not null,
  created_at timestamptz not null default now(),
  constraint sms_meaningful_activity_source_unique unique(user_id, source_table, source_id)
);
create index if not exists sms_meaningful_activity_user_time_idx
  on public.sms_meaningful_activity_events(user_id, activity_at desc);
alter table public.sms_meaningful_activity_events enable row level security;
revoke all on public.sms_meaningful_activity_events from public, anon, authenticated;
grant select, insert on public.sms_meaningful_activity_events to service_role;

create or replace function public.record_sms_meaningful_activity()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  v_row jsonb := to_jsonb(new);
  v_user uuid;
  v_source_id text;
  v_table text := tg_table_name;
begin
  v_user := nullif(v_row ->> tg_argv[0], '')::uuid;
  v_source_id := coalesce(v_row ->> 'id', v_row ->> 'client_msg_id', md5(v_row::text));
  if v_user is null or not exists(select 1 from public.users u where u.id=v_user) then return new; end if;

  if v_table in ('posts','community_posts') then
    if coalesce(v_row ->> 'deleted_at','') <> '' then return new; end if;
    if coalesce(v_row ->> 'published_at','') = ''
       and lower(coalesce(v_row ->> 'status','')) not in ('published','active','approved') then return new; end if;
  elsif v_table='listings' then
    if coalesce(v_row ->> 'removed_at','') <> '' then return new; end if;
    if coalesce((v_row ->> 'is_active')::boolean,false) is not true
       and coalesce(v_row ->> 'published_at','') = '' then return new; end if;
  elsif v_table in ('chat_messages','marketplace_messages') then
    if length(trim(coalesce(v_row ->> 'message_text',''))) = 0
       and coalesce(v_row ->> 'media_url','') = '' then return new; end if;
    if lower(coalesce(v_row ->> 'status','')) in ('deleted','removed','rejected','hidden') then return new; end if;
  elsif v_table in ('post_comments','community_post_comments') then
    if length(trim(coalesce(v_row ->> 'content',''))) = 0
       or coalesce(v_row ->> 'deleted_at','') <> '' then return new; end if;
    if lower(coalesce(v_row ->> 'status','')) in ('deleted','removed','rejected','hidden','flagged') then return new; end if;
  elsif v_table='post_engagement_events' then
    if lower(coalesce(v_row ->> 'event_type','')) <> 'share' then return new; end if;
  end if;

  insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
  values(v_user,statement_timestamp(),v_table,v_source_id)
  on conflict(user_id,source_table,source_id) do nothing;
  return new;
exception when others then
  raise warning 'sms activity event could not be recorded for table %',tg_table_name;
  return new;
end;
$function$;

create or replace function public.record_sms_order_seller_activity()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if new.seller_id is not null and exists(select 1 from public.users u where u.id=new.seller_id) then
    insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
    values(new.seller_id,coalesce(new.escrow_created_at,new.updated_at,now()),'orders_seller',new.id::text)
    on conflict(user_id,source_table,source_id) do nothing;
  end if;
  return new;
exception when others then
  raise warning 'SMS seller activity event could not be recorded for order';
  return new;
end;
$function$;

drop trigger if exists sms_activity_posts_insert on public.posts;
create trigger sms_activity_posts_insert after insert on public.posts
for each row execute function public.record_sms_meaningful_activity('author_id');
drop trigger if exists sms_activity_posts_publish_update on public.posts;
create trigger sms_activity_posts_publish_update after update of status,published_at,deleted_at on public.posts
for each row execute function public.record_sms_meaningful_activity('author_id');

drop trigger if exists sms_activity_community_posts_insert on public.community_posts;
create trigger sms_activity_community_posts_insert after insert on public.community_posts
for each row execute function public.record_sms_meaningful_activity('author_id');
drop trigger if exists sms_activity_community_posts_publish_update on public.community_posts;
create trigger sms_activity_community_posts_publish_update after update of status,published_at,deleted_at on public.community_posts
for each row execute function public.record_sms_meaningful_activity('author_id');

drop trigger if exists sms_activity_listings_insert on public.listings;
create trigger sms_activity_listings_insert after insert on public.listings
for each row execute function public.record_sms_meaningful_activity('seller_id');
drop trigger if exists sms_activity_listings_publish_update on public.listings;
create trigger sms_activity_listings_publish_update after update of status,published_at,is_active,removed_at on public.listings
for each row execute function public.record_sms_meaningful_activity('seller_id');

drop trigger if exists sms_activity_chat_messages_insert on public.chat_messages;
create trigger sms_activity_chat_messages_insert after insert on public.chat_messages
for each row execute function public.record_sms_meaningful_activity('sender_id');
drop trigger if exists sms_activity_marketplace_messages_insert on public.marketplace_messages;
create trigger sms_activity_marketplace_messages_insert after insert on public.marketplace_messages
for each row execute function public.record_sms_meaningful_activity('sender_id');
drop trigger if exists sms_activity_post_comments_insert on public.post_comments;
create trigger sms_activity_post_comments_insert after insert on public.post_comments
for each row execute function public.record_sms_meaningful_activity('author_id');
drop trigger if exists sms_activity_community_comments_insert on public.community_post_comments;
create trigger sms_activity_community_comments_insert after insert on public.community_post_comments
for each row execute function public.record_sms_meaningful_activity('author_id');
drop trigger if exists sms_activity_reviews_insert on public.marketplace_order_reviews;
create trigger sms_activity_reviews_insert after insert on public.marketplace_order_reviews
for each row execute function public.record_sms_meaningful_activity('buyer_id');
drop trigger if exists sms_activity_orders_insert on public.orders;
create trigger sms_activity_orders_insert after insert on public.orders
for each row execute function public.record_sms_meaningful_activity('buyer_id');
drop trigger if exists sms_activity_order_seller_insert on public.orders;
create trigger sms_activity_order_seller_insert after insert on public.orders
for each row execute function public.record_sms_order_seller_activity();
drop trigger if exists sms_activity_post_engagement_insert on public.post_engagement_events;
create trigger sms_activity_post_engagement_insert after insert on public.post_engagement_events
for each row execute function public.record_sms_meaningful_activity('user_id');

-- Backfill only verifiable events from existing authored content, messages, comments,
-- marketplace reviews and orders. It intentionally does not infer logins or page views.
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select p.author_id,coalesce(p.published_at,p.created_at),'posts',p.id
from public.posts p join public.users u on u.id=p.author_id
where p.deleted_at is null and (p.published_at is not null or lower(coalesce(p.status,'')) in ('published','active','approved'))
and coalesce(p.published_at,p.created_at)>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select c.author_id,coalesce(c.published_at,c.created_at),'community_posts',c.id
from public.community_posts c join public.users u on u.id=c.author_id
where c.deleted_at is null and (c.published_at is not null or lower(coalesce(c.status,'')) in ('published','active','approved'))
and coalesce(c.published_at,c.created_at)>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select l.seller_id,coalesce(l.published_at,l.created_at),'listings',l.id::text
from public.listings l join public.users u on u.id=l.seller_id
where l.removed_at is null and (l.published_at is not null or l.is_active is true)
and coalesce(l.published_at,l.created_at)>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select m.sender_id,m.created_at,'chat_messages',m.id
from public.chat_messages m join public.users u on u.id=m.sender_id
where (length(trim(coalesce(m.message_text,'')))>0 or coalesce(m.media_url,'')<>'')
and m.created_at>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select m.sender_id,m.created_at,'marketplace_messages',m.id
from public.marketplace_messages m join public.users u on u.id=m.sender_id
where length(trim(coalesce(m.message_text,'')))>0 and m.created_at>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select c.author_id,c.created_at,'post_comments',c.id
from public.post_comments c join public.users u on u.id=c.author_id
where length(trim(coalesce(c.content,'')))>0 and c.deleted_at is null
and lower(coalesce(c.status,'')) not in ('deleted','removed','rejected','hidden','flagged')
and c.created_at>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select c.author_id,c.created_at,'community_post_comments',c.id
from public.community_post_comments c join public.users u on u.id=c.author_id
where length(trim(coalesce(c.content,'')))>0 and c.deleted_at is null
and lower(coalesce(c.status,'')) not in ('deleted','removed','rejected','hidden','flagged')
and c.created_at>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select r.buyer_id,r.created_at,'marketplace_order_reviews',r.id
from public.marketplace_order_reviews r join public.users u on u.id=r.buyer_id
where coalesce(r.status,'') not in ('removed','hidden','rejected','flagged')
and r.created_at>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select o.buyer_id,coalesce(o.escrow_created_at,o.updated_at),'orders',o.id::text
from public.orders o join public.users u on u.id=o.buyer_id
where coalesce(o.escrow_created_at,o.updated_at)>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select o.seller_id,coalesce(o.escrow_created_at,o.updated_at),'orders_seller',o.id::text
from public.orders o join public.users u on u.id=o.seller_id
where coalesce(o.escrow_created_at,o.updated_at)>=now()-interval '371 days'
on conflict do nothing;
insert into public.sms_meaningful_activity_events(user_id,activity_at,source_table,source_id)
select e.user_id,e.created_at,'post_engagement_events',e.id
from public.post_engagement_events e join public.users u on u.id=e.user_id
where lower(coalesce(e.event_type,''))='share' and e.created_at>=now()-interval '371 days'
on conflict do nothing;

create or replace function public.sms_unlock_eval(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare
  v_member boolean:=false; v_sales int:=0; v_reviews int:=0; v_avg numeric:=0;
  v_lost int:=0; v_trust boolean:=false; v_created timestamptz; v_age int:=0;
  v_active boolean:=false; v_banned boolean:=false; v_reasons text[]:='{}';
  v_phone_verified boolean:=false; v_completed_week int:=0; v_weeks_with_activity int:=0;
  v_latest_activity timestamptz;
  c_sales int:=public.sms_cfg('sms_trust_min_sales',5);
  c_reviews int:=public.sms_cfg('sms_trust_min_reviews',3);
  c_rating numeric:=public.sms_cfg('sms_trust_min_rating',4.0);
  c_lost int:=public.sms_cfg('sms_trust_max_lost_disputes',1);
begin
  if p_user is null then return jsonb_build_object('ok',true,'unlocked',false,'reasons','[]'::jsonb,'error','user_id_required'); end if;
  select exists(select 1 from public.user_memberships m join public.subscription_payments sp
    on sp.membership_id=m.id and sp.user_id=m.user_id and sp.status='succeeded'
    where m.user_id=p_user and m.status='active' and coalesce(m.starts_at,m.created_at)<=now()
    and (m.expires_at is null or m.expires_at>now())) into v_member;
  select count(*) into v_sales from public.orders where seller_id=p_user and escrow_status in ('released','auto_released_48h');
  select count(*),coalesce(avg(rating),0) into v_reviews,v_avg from public.marketplace_order_reviews
    where seller_id=p_user and coalesce(status,'') not in ('removed','hidden','rejected','flagged');
  select count(*) into v_lost from public.order_disputes d join public.orders o on o.id=d.order_id
    where d.order_type='product' and o.seller_id=p_user and d.status='resolved'
    and d.outcome in ('buyer_wins','refund_to_buyer');
  v_trust:=v_sales>=c_sales and v_reviews>=c_reviews and v_avg>=c_rating and v_lost<=c_lost;
  select a.created_at,coalesce(u.is_phone_verified,false),
    (coalesce(ac.is_banned,false) or coalesce(u.banned,false) or coalesce(ac.is_deactivated,false)
     or coalesce(u.is_deactivated,false) or coalesce(u.deleted_at is not null,false)
     or coalesce(u.account_status,'active')<>'active')
  into v_created,v_phone_verified,v_banned
  from auth.users a left join public.users u on u.id=a.id
  left join public.account_controls ac on ac.user_id=a.id where a.id=p_user;
  v_age:=coalesce(floor(extract(epoch from(now()-v_created))/86400)::int,0);
  v_completed_week:=greatest(floor(extract(epoch from(now()-v_created))/604800)::int,0);
  if v_created is not null and v_age>=365 and v_completed_week>=52 then
    select count(distinct floor(extract(epoch from(e.activity_at-v_created))/604800)::int),max(e.activity_at)
    into v_weeks_with_activity,v_latest_activity
    from public.sms_meaningful_activity_events e
    where e.user_id=p_user
      and e.activity_at>=v_created+make_interval(secs=>(v_completed_week-52)*604800)
      and e.activity_at<v_created+make_interval(secs=>v_completed_week*604800);
  end if;
  v_active:=v_age>=365 and v_completed_week>=52 and v_weeks_with_activity=52 and not coalesce(v_banned,false);
  if v_member then v_reasons:=v_reasons||'membership'; end if;
  if v_trust then v_reasons:=v_reasons||'trust_badge'; end if;
  if v_active then v_reasons:=v_reasons||'one_year_active'; end if;
  return jsonb_build_object(
    'ok',true,'unlocked',coalesce(array_length(v_reasons,1),0)>0 and not coalesce(v_banned,false),
    'reasons',to_jsonb(v_reasons),'phone_verified',coalesce(v_phone_verified,false),
    'membership',jsonb_build_object('ok',v_member),
    'trust_badge',jsonb_build_object('ok',v_trust,'sales',v_sales,'sales_needed',c_sales,'reviews',v_reviews,
      'reviews_needed',c_reviews,'avg_rating',round(v_avg,2),'rating_needed',c_rating,
      'lost_disputes',v_lost,'lost_disputes_allowed',c_lost),
    'marketplace_trust_rating_badge',jsonb_build_object('ok',v_trust,'sales',v_sales,'sales_needed',c_sales,
      'reviews',v_reviews,'reviews_needed',c_reviews,'avg_rating',round(v_avg,2),'rating_needed',c_rating,
      'lost_disputes',v_lost,'lost_disputes_allowed',c_lost),
    'one_year_active',jsonb_build_object('ok',v_active,'account_age_days',v_age,'days_needed',365,
      'weeks_required',52,'weeks_completed',v_completed_week,'weeks_with_activity',v_weeks_with_activity,
      'weeks_missing',greatest(52-v_weeks_with_activity,0),'last_meaningful_activity_at',v_latest_activity,
      'rule','Account age at least 365 days and one meaningful action in each of the last 52 completed account-anchored weeks')
  );
end $function$;
revoke all on function public.sms_unlock_eval(uuid) from public,anon,authenticated;
grant execute on function public.sms_unlock_eval(uuid) to service_role;

create or replace function public.sms_unlock_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare v_user uuid:=auth.uid(); v_result jsonb; v_enabled boolean:=public.sms_enabled();
begin
  if v_user is null then return jsonb_build_object('ok',false,'unlocked',false,'enabled',v_enabled,'available',false,'error','not authenticated'); end if;
  v_result:=public.sms_unlock_eval(v_user);
  return v_result||jsonb_build_object('enabled',v_enabled,'available',coalesce((v_result->>'unlocked')::boolean,false) and v_enabled);
end $function$;
revoke all on function public.sms_unlock_status() from public,anon;
grant execute on function public.sms_unlock_status() to authenticated,service_role;

create or replace function public.admin_get_sms_verification_enabled()
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
begin
  if auth.uid() is null then return jsonb_build_object('ok',false,'error','not authenticated'); end if;
  if not(public.is_super_admin() or public.is_owner()) then
    return jsonb_build_object('ok',false,'error','owner_or_super_admin_required');
  end if;
  return jsonb_build_object('ok',true,'enabled',public.sms_enabled());
end $function$;
revoke all on function public.admin_get_sms_verification_enabled() from public,anon;
grant execute on function public.admin_get_sms_verification_enabled() to authenticated;

-- Extend the existing financial-setting RPC with exactly one boolean security setting.
create or replace function public.admin_set_app_setting(p_key text,p_value text)
returns jsonb language plpgsql security definer set search_path = public,pg_temp as $function$
declare v_actor uuid:=auth.uid(); v_old text; v_numeric numeric; v_value text:=trim(coalesce(p_value,''));
begin
  if v_actor is null then return jsonb_build_object('ok',false,'error','not authenticated'); end if;
  if not(public.is_super_admin() or public.is_owner()) then
    return jsonb_build_object('ok',false,'error','owner_or_super_admin_required');
  end if;
  if p_key='sms_verification_enabled' then
    if lower(v_value) not in ('true','false') then return jsonb_build_object('ok',false,'error','SMS setting must be true or false'); end if;
  elsif p_key in ('fee_pct_member','fee_fixed_member','fee_pct_non_member','fee_fixed_non_member',
    'referral_l1_points','membership_fee','subscription_fee') then
    begin v_numeric:=v_value::numeric; exception when others then
      return jsonb_build_object('ok',false,'error','invalid numeric value'); end;
    if v_numeric<0 or (p_key like 'fee_pct_%' and v_numeric>100) or v_numeric>1000000000000 then
      return jsonb_build_object('ok',false,'error','setting value out of range'); end if;
  else return jsonb_build_object('ok',false,'error','invalid setting key'); end if;
  select value into v_old from public.app_settings where key=p_key for update;
  insert into public.app_settings(key,value,updated_at)
    values(p_key,case when p_key='sms_verification_enabled' then lower(v_value) else v_value end,now())
    on conflict(key) do update set value=excluded.value,updated_at=now();
  if p_key in ('membership_fee','subscription_fee') then
    update public.membership_plans set price_amount=round(v_numeric)::bigint,updated_at=now() where code='membership_yearly';
  end if;
  insert into public.admin_audit_log(actor_id,action,target_table,old_value,new_value)
    values(v_actor,'set_app_setting','app_settings',jsonb_build_object('key',p_key,'value',v_old),
      jsonb_build_object('key',p_key,'value',case when p_key='sms_verification_enabled' then lower(v_value) else v_value end));
  return jsonb_build_object('ok',true,'key',p_key,'value',case when p_key='sms_verification_enabled' then lower(v_value) else v_value end);
end $function$;
revoke all on function public.admin_set_app_setting(text,text) from public,anon;
grant execute on function public.admin_set_app_setting(text,text) to authenticated;

insert into public.app_settings(key,value,updated_at)
values('sms_verification_enabled','true',now())
on conflict(key) do update set value='true',updated_at=now();
