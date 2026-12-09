-- Extend the central notification stream to moderation, referrals, boosts and disputes.
create or replace function private.notify_listing_moderation_status()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text; v_body text; v_status text;
begin
  if new.moderation_status is not distinct from old.moderation_status then return new; end if;
  v_status:=coalesce(new.moderation_status,'updated');
  if v_status='approved' then
    v_title:='Your listing is approved'; v_body:='Your marketplace listing "'||left(coalesce(new.title,'listing'),100)||'" is now approved.';
  elsif v_status in ('rejected','blocked','removed') then
    v_title:='Your listing needs attention'; v_body:='Your marketplace listing "'||left(coalesce(new.title,'listing'),100)||'" was not approved. Review the moderation feedback in your listing.';
  else
    v_title:='Listing status updated'; v_body:='Your marketplace listing status is now '||v_status||'.';
  end if;
  perform private.emit_notification(new.seller_id,null,'listing_moderation_status','marketplace',v_title,v_body,
    'listing',new.id::text,'/marketplace','listing_moderation:'||new.id::text||':'||v_status,
    jsonb_build_object('listing_id',new.id,'moderation_status',v_status));
  return new;
end;
$$;
revoke all on function private.notify_listing_moderation_status() from public,anon,authenticated;
drop trigger if exists listings_moderation_notification on public.listings;
create trigger listings_moderation_notification after update of moderation_status on public.listings
for each row execute function private.notify_listing_moderation_status();

create or replace function private.notify_referral_status()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text; v_body text; v_key text;
begin
  if new.status is not distinct from old.status and new.bonus_paid is not distinct from old.bonus_paid then return new; end if;
  if new.bonus_paid is true and old.bonus_paid is distinct from true then
    v_title:='Referral reward unlocked'; v_body:='Your referral reward is now available.';
  else
    v_title:='Referral status updated'; v_body:='Your referral status is now '||coalesce(new.status,'updated')||'.';
  end if;
  v_key:='referral:'||new.id::text||':'||coalesce(new.status,'')||':'||coalesce(new.bonus_paid::text,'false');
  perform private.emit_notification(new.referrer_id,new.referred_id,'referral_status_changed','growth',v_title,v_body,
    'referral',new.id::text,'/referrals',v_key,
    jsonb_build_object('referral_id',new.id,'status',new.status,'points',new.points,'bonus_paid',new.bonus_paid));
  return new;
end;
$$;
revoke all on function private.notify_referral_status() from public,anon,authenticated;
drop trigger if exists referrals_status_notification on public.referrals;
create trigger referrals_status_notification after update of status,bonus_paid on public.referrals
for each row execute function private.notify_referral_status();

create or replace function private.notify_boost_campaign_status()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text; v_body text; v_status text;
begin
  if new.status is not distinct from old.status then return new; end if;
  v_status:=coalesce(new.status,'updated');
  if v_status in ('active','running') then
    v_title:='Your boost is active'; v_body:='Your CenPaya boost campaign is now active.';
  elsif v_status in ('completed','expired') then
    v_title:='Your boost has ended'; v_body:='Your CenPaya boost campaign has ended.';
  elsif v_status in ('failed','rejected','cancelled') then
    v_title:='Your boost needs attention'; v_body:='Your CenPaya boost campaign status is now '||v_status||'.';
  else
    v_title:='Boost status updated'; v_body:='Your CenPaya boost campaign status is now '||v_status||'.';
  end if;
  perform private.emit_notification(new.owner_user_id,null,'boost_campaign_status','growth',v_title,v_body,
    'boost_campaign',new.id::text,'/boosts','boost_campaign:'||new.id::text||':'||v_status,
    jsonb_build_object('campaign_id',new.id,'status',v_status,'listing_id',new.listing_id));
  return new;
end;
$$;
revoke all on function private.notify_boost_campaign_status() from public,anon,authenticated;
drop trigger if exists boost_campaigns_status_notification on public.boost_campaigns;
create trigger boost_campaigns_status_notification after update of status on public.boost_campaigns
for each row execute function private.notify_boost_campaign_status();

create or replace function private.notify_order_dispute_status()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_buyer uuid; v_seller uuid; v_status text; v_body text;
begin
  if tg_op='UPDATE' and new.status is not distinct from old.status then return new; end if;
  select buyer_id,seller_id into v_buyer,v_seller from public.orders where id=new.order_id;
  if not found then select buyer_id,seller_id into v_buyer,v_seller from public.service_orders where id=new.order_id; end if;
  v_status:=coalesce(new.status,'updated');
  v_body:='An order dispute is now '||v_status||'. Open the order to review the latest details.';
  perform private.emit_notification(v_buyer,new.raised_by,'order_dispute_status','orders','Order dispute update',v_body,
    'order',new.order_id::text,'/orders','order_dispute:'||new.id::text||':'||v_status||':buyer',
    jsonb_build_object('dispute_id',new.id,'order_id',new.order_id,'status',v_status));
  perform private.emit_notification(v_seller,new.raised_by,'order_dispute_status','orders','Order dispute update',v_body,
    'order',new.order_id::text,'/orders','order_dispute:'||new.id::text||':'||v_status||':seller',
    jsonb_build_object('dispute_id',new.id,'order_id',new.order_id,'status',v_status));
  return new;
end;
$$;
revoke all on function private.notify_order_dispute_status() from public,anon,authenticated;
drop trigger if exists order_disputes_notification on public.order_disputes;
create trigger order_disputes_notification after insert or update of status on public.order_disputes
for each row execute function private.notify_order_dispute_status();

create or replace function private.notify_account_moderation_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text; v_body text;
begin
  if new.target_user_id is null then return new; end if;
  v_title:='Account moderation update';
  v_body:='A moderation action was applied to your account: '||left(coalesce(new.action,'updated'),80)||'.';
  if nullif(trim(coalesce(new.reason,'')),'') is not null then v_body:=v_body||' Reason: '||left(new.reason,400); end if;
  perform private.emit_notification(new.target_user_id,new.actor_id,'account_moderation_event','admin',v_title,v_body,
    'account',new.target_user_id::text,'/settings','moderation_event:'||new.id::text,
    jsonb_build_object('moderation_event_id',new.id,'action',new.action,'new_state',new.new_state));
  return new;
end;
$$;
revoke all on function private.notify_account_moderation_event() from public,anon,authenticated;
drop trigger if exists moderation_events_notification on public.moderation_events;
create trigger moderation_events_notification after insert on public.moderation_events
for each row execute function private.notify_account_moderation_event();
