-- Extend central notification preferences and add marketplace/wallet event automation.
alter table public.notification_preferences
  add column if not exists marketplace_notifications_enabled boolean not null default true,
  add column if not exists financial_notifications_enabled boolean not null default true,
  add column if not exists growth_notifications_enabled boolean not null default true,
  add column if not exists admin_notifications_enabled boolean not null default true;

insert into public.notification_preferences(user_id,marketplace_notifications_enabled,financial_notifications_enabled,growth_notifications_enabled,admin_notifications_enabled)
select id,true,true,true,true from public.users on conflict(user_id) do nothing;

create or replace function private.emit_notification(
  p_recipient uuid,p_actor uuid,p_type text,p_category text,p_title text,p_body text,
  p_entity_type text,p_entity_id text,p_link_url text,p_dedupe_key text,p_data jsonb default '{}'::jsonb
)
returns text language plpgsql security definer set search_path=''
as $$
declare v_prefs public.notification_preferences%rowtype; v_enabled boolean:=true; v_id text; v_email text; v_phone text;
begin
  if p_recipient is null or (p_actor is not null and p_actor=p_recipient) then return null; end if;
  select * into v_prefs from public.notification_preferences where user_id=p_recipient;
  if found then
    case p_category
      when 'chat' then v_enabled:=v_prefs.chat_notifications_enabled;
      when 'social' then v_enabled:=v_prefs.social_notifications_enabled;
      when 'comments' then v_enabled:=v_prefs.comment_notifications_enabled;
      when 'followers' then v_enabled:=v_prefs.follower_notifications_enabled;
      when 'friends' then v_enabled:=v_prefs.friend_notifications_enabled;
      when 'mentions' then v_enabled:=v_prefs.mention_notifications_enabled;
      when 'orders' then v_enabled:=v_prefs.order_notifications_enabled;
      when 'security' then v_enabled:=v_prefs.security_notifications_enabled;
      when 'system' then v_enabled:=v_prefs.system_notifications_enabled;
      when 'marketing' then v_enabled:=v_prefs.marketing_notifications_enabled;
      when 'marketplace' then v_enabled:=v_prefs.marketplace_notifications_enabled;
      when 'financial' then v_enabled:=v_prefs.financial_notifications_enabled;
      when 'growth' then v_enabled:=v_prefs.growth_notifications_enabled;
      when 'admin' then v_enabled:=v_prefs.admin_notifications_enabled;
      else v_enabled:=true;
    end case;
  end if;
  if not coalesce(v_enabled,true) then return null; end if;
  insert into public.notifications(id,recipient_id,actor_id,notification_type,entity_type,entity_id,title,body,link_url,category,priority,source,dedupe_key,data)
  values(gen_random_uuid()::text,p_recipient,p_actor,left(p_type,64),p_entity_type,p_entity_id,left(p_title,160),left(p_body,1000),p_link_url,p_category,'normal','database_event',p_dedupe_key,coalesce(p_data,'{}'::jsonb))
  on conflict(dedupe_key) where dedupe_key is not null do nothing returning id into v_id;
  if v_id is null then return null; end if;
  if coalesce(v_prefs.push_enabled,true) then
    insert into public.notification_outbox(notification_id,channel,device_id,payload)
    select v_id,'push',d.id,jsonb_build_object('notification_id',v_id,'title',left(p_title,160),'body',left(p_body,1000),'link_url',p_link_url)
    from public.notification_devices d where d.user_id=p_recipient and d.is_active and d.revoked_at is null on conflict do nothing;
  end if;
  select email,phone into v_email,v_phone from public.users where id=p_recipient;
  if coalesce(v_prefs.email_enabled,true) and v_email is not null then
    insert into public.notification_outbox(notification_id,channel,payload)
    values(v_id,'email',jsonb_build_object('to',v_email,'subject',left(p_title,160),'body',left(p_body,1000))) on conflict do nothing;
  end if;
  if coalesce(v_prefs.sms_enabled,false) and v_phone is not null then
    insert into public.notification_outbox(notification_id,channel,payload)
    values(v_id,'sms',jsonb_build_object('to',v_phone,'body',left(p_title||': '||coalesce(p_body,''),500))) on conflict do nothing;
  end if;
  return v_id;
end;
$$;
revoke all on function private.emit_notification(uuid,uuid,text,text,text,text,text,text,text,text,jsonb) from public,anon,authenticated;

create or replace function private.notify_marketplace_favorite()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_seller uuid; v_title text; v_actor text;
begin
  select seller_id,title into v_seller,v_title from public.marketplace_listings where id=new.listing_id and deleted_at is null;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_actor from public.users where id=new.user_id;
  perform private.emit_notification(v_seller,new.user_id,'listing_favorite','marketplace','Your listing was saved',
    coalesce(v_actor,'Someone')||' saved your listing "'||left(coalesce(v_title,'listing'),100)||'"',
    'listing',new.listing_id::text,'/listing/'||new.listing_id::text,
    'listing_favorite:'||new.listing_id::text||':'||new.user_id::text,jsonb_build_object('listing_id',new.listing_id));
  return new;
end;
$$;
revoke all on function private.notify_marketplace_favorite() from public,anon,authenticated;
drop trigger if exists marketplace_favorites_create_notification on public.marketplace_favorites;
create trigger marketplace_favorites_create_notification after insert on public.marketplace_favorites for each row execute function private.notify_marketplace_favorite();

create or replace function private.notify_wallet_balance_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.available_funds is not distinct from old.available_funds then return new; end if;
  perform private.emit_notification(new.user_id,null,'wallet_balance_changed','financial','Wallet balance updated',
    'Your available wallet balance has changed. Open your wallet for details.',
    'wallet',new.user_id::text,'/wallet','wallet_balance:'||new.user_id::text||':'||new.updated_at::text,
    jsonb_build_object('updated_at',new.updated_at));
  return new;
end;
$$;
revoke all on function private.notify_wallet_balance_change() from public,anon,authenticated;
drop trigger if exists wallets_create_notification on public.wallets;
create trigger wallets_create_notification after update of available_funds on public.wallets for each row execute function private.notify_wallet_balance_change();
