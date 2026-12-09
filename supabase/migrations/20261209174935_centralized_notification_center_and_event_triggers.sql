-- Centralized, cross-product notification center.
-- The live project migration with this version was applied directly before this file was committed.
-- This source file mirrors the installed schema and event automation.

alter table public.notifications
  add column if not exists category text not null default 'system',
  add column if not exists priority text not null default 'normal',
  add column if not exists source text not null default 'app',
  add column if not exists dedupe_key text,
  add column if not exists data jsonb not null default '{}'::jsonb,
  add column if not exists expires_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc, id desc);
create index if not exists notifications_unread_recipient_idx
  on public.notifications (recipient_id, created_at desc) where is_read = false;
create unique index if not exists notifications_dedupe_key_uidx
  on public.notifications (dedupe_key) where dedupe_key is not null;

alter table public.notification_preferences
  add column if not exists chat_notifications_enabled boolean not null default true,
  add column if not exists mention_notifications_enabled boolean not null default true,
  add column if not exists security_notifications_enabled boolean not null default true,
  add column if not exists system_notifications_enabled boolean not null default true;
  
alter table public.notification_preferences
  add column if not exists marketplace_notifications_enabled boolean not null default true,
  add column if not exists financial_notifications_enabled boolean not null default true,
  add column if not exists growth_notifications_enabled boolean not null default true,
  add column if not exists admin_notifications_enabled boolean not null default true;


alter table public.notification_preferences
  alter column push_enabled set default true,
  alter column email_enabled set default true,
  alter column sms_enabled set default false,
  alter column social_notifications_enabled set default true,
  alter column comment_notifications_enabled set default true,
  alter column follower_notifications_enabled set default true,
  alter column friend_notifications_enabled set default true,
  alter column marketing_notifications_enabled set default false,
  alter column order_notifications_enabled set default true;

insert into public.notification_preferences (
  user_id,push_enabled,email_enabled,sms_enabled,social_notifications_enabled,
  comment_notifications_enabled,follower_notifications_enabled,friend_notifications_enabled,
  marketing_notifications_enabled,order_notifications_enabled,chat_notifications_enabled,
  mention_notifications_enabled,security_notifications_enabled,system_notifications_enabled
)
select id,true,true,false,true,true,true,true,false,true,true,true,true,true from public.users
on conflict (user_id) do nothing;

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_id text not null references public.notifications(id) on delete cascade,
  channel text not null check (channel in ('push','email','sms')),
  device_id text references public.notification_devices(id) on delete set null,
  status text not null default 'queued' check (status in ('queued','processing','sent','failed','dead','cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists notification_outbox_dedupe_uidx
  on public.notification_outbox (notification_id,channel,coalesce(device_id,''));
create index if not exists notification_outbox_ready_idx
  on public.notification_outbox (available_at,created_at) where status='queued';
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from public,anon,authenticated;
grant all on public.notification_outbox to service_role;

create schema if not exists private;
revoke all on schema private from public,anon,authenticated;

create or replace function private.seed_notification_preferences()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.notification_preferences(
    user_id,push_enabled,email_enabled,sms_enabled,social_notifications_enabled,
    comment_notifications_enabled,follower_notifications_enabled,friend_notifications_enabled,
    marketing_notifications_enabled,order_notifications_enabled,chat_notifications_enabled,
    mention_notifications_enabled,security_notifications_enabled,system_notifications_enabled
  ) values(new.id,true,true,false,true,true,true,true,false,true,true,true,true,true)
  on conflict(user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.seed_notification_preferences() from public,anon,authenticated;
drop trigger if exists users_seed_notification_preferences on public.users;
create trigger users_seed_notification_preferences after insert on public.users
for each row execute function private.seed_notification_preferences();

create or replace function private.emit_notification(
  p_recipient uuid,p_actor uuid,p_type text,p_category text,p_title text,p_body text,
  p_entity_type text,p_entity_id text,p_link_url text,p_dedupe_key text,p_data jsonb default '{}'::jsonb
)
returns text language plpgsql security definer set search_path=''
as $$
declare v_prefs public.notification_preferences%rowtype; v_enabled boolean:=true; v_id text;
  v_email text; v_phone text;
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
  insert into public.notifications(
    id,recipient_id,actor_id,notification_type,entity_type,entity_id,title,body,link_url,
    category,priority,source,dedupe_key,data
  ) values(gen_random_uuid()::text,p_recipient,p_actor,left(p_type,64),p_entity_type,p_entity_id,
    left(p_title,160),left(p_body,1000),p_link_url,p_category,'normal','database_event',p_dedupe_key,coalesce(p_data,'{}'::jsonb))
  on conflict(dedupe_key) where dedupe_key is not null do nothing returning id into v_id;
  if v_id is null then return null; end if;
  if coalesce(v_prefs.push_enabled,true) then
    insert into public.notification_outbox(notification_id,channel,device_id,payload)
    select v_id,'push',d.id,jsonb_build_object('notification_id',v_id,'title',left(p_title,160),'body',left(p_body,1000),'link_url',p_link_url)
    from public.notification_devices d where d.user_id=p_recipient and d.is_active and d.revoked_at is null
    on conflict do nothing;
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

create or replace function private.notify_chat_message()
returns trigger language plpgsql security definer set search_path=''
as $$
declare r record; v_sender text; v_body text;
begin
  if new.status='deleted' then return new; end if;
  select coalesce(nullif(display_name,''),'@'||username,'New message') into v_sender from public.users where id=new.sender_id;
  v_body:=case when new.message_type='image' then 'Sent a photo'
    when new.message_type='voice_note' then 'Sent a voice message'
    when new.message_type='video' or new.video_asset_id is not null then 'Sent a video'
    when new.message_type='file' then 'Sent a file'
    when new.message_type='shared_post' then 'Shared a post'
    else left(coalesce(new.message_text,''),180) end;
  for r in select user_id from public.chat_thread_members
    where thread_id=new.thread_id and user_id<>new.sender_id and left_at is null
  loop
    perform private.emit_notification(r.user_id,new.sender_id,'chat_message','chat',v_sender,v_body,
      'chat',new.thread_id,'/chat/'||new.thread_id,'chat_message:'||new.id||':'||r.user_id::text,
      jsonb_build_object('thread_id',new.thread_id,'message_id',new.id,'message_type',new.message_type));
  end loop;
  return new;
end;
$$;
revoke all on function private.notify_chat_message() from public,anon,authenticated;
drop trigger if exists chat_messages_create_notification on public.chat_messages;
create trigger chat_messages_create_notification after insert on public.chat_messages
for each row execute function private.notify_chat_message();

create or replace function private.notify_friend_request()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_name text;
begin
  if tg_op='INSERT' and new.status='pending' then
    select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=new.requester_id;
    perform private.emit_notification(new.recipient_id,new.requester_id,'friend_request','friends','New friend request',
      coalesce(v_name,'Someone')||' sent you a friend request','user',new.requester_id::text,'/seller/'||new.requester_id::text,
      'friend_request:'||new.id,jsonb_build_object('friend_request_id',new.id));
  elsif tg_op='UPDATE' and old.status is distinct from new.status and new.status='accepted' then
    select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=new.recipient_id;
    perform private.emit_notification(new.requester_id,new.recipient_id,'friend_request_accepted','friends','Friend request accepted',
      coalesce(v_name,'Someone')||' accepted your friend request','user',new.recipient_id::text,'/seller/'||new.recipient_id::text,
      'friend_request_accepted:'||new.id,jsonb_build_object('friend_request_id',new.id));
  end if;
  return new;
end;
$$;
revoke all on function private.notify_friend_request() from public,anon,authenticated;
drop trigger if exists friend_requests_create_notification on public.friend_requests;
create trigger friend_requests_create_notification after insert or update of status on public.friend_requests
for each row execute function private.notify_friend_request();

create or replace function private.notify_new_follower()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_name text;
begin
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=new.follower_id;
  perform private.emit_notification(new.following_id,new.follower_id,'new_follower','followers','New follower',
    coalesce(v_name,'Someone')||' started following you','user',new.follower_id::text,'/seller/'||new.follower_id::text,
    'new_follower:'||new.follower_id::text||':'||new.following_id::text,jsonb_build_object('follower_id',new.follower_id));
  return new;
end;
$$;
revoke all on function private.notify_new_follower() from public,anon,authenticated;
drop trigger if exists user_follows_create_notification on public.user_follows;
create trigger user_follows_create_notification after insert on public.user_follows
for each row execute function private.notify_new_follower();

create or replace function private.notify_post_comment()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_recipient uuid; v_name text; v_kind text;
begin
  if new.deleted_at is not null then return new; end if;
  if new.parent_comment_id is not null then
    select author_id into v_recipient from public.post_comments where id=new.parent_comment_id and deleted_at is null;
  end if;
  if v_recipient is null then
    select author_id into v_recipient from public.posts where id=new.post_id and deleted_at is null;
  end if;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=new.author_id;
  v_kind:=case when new.parent_comment_id is null then 'post_comment' else 'comment_reply' end;
  perform private.emit_notification(v_recipient,new.author_id,v_kind,'comments',
    case when new.parent_comment_id is null then 'New comment on your post' else 'New reply to your comment' end,
    coalesce(v_name,'Someone')||': '||left(new.content,180),'post',new.post_id,'/post/'||new.post_id,
    v_kind||':'||new.id,jsonb_build_object('post_id',new.post_id,'comment_id',new.id));
  return new;
end;
$$;
revoke all on function private.notify_post_comment() from public,anon,authenticated;
drop trigger if exists post_comments_create_notification on public.post_comments;
create trigger post_comments_create_notification after insert on public.post_comments
for each row execute function private.notify_post_comment();

create or replace function private.notify_post_reaction()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_recipient uuid; v_name text;
begin
  select author_id into v_recipient from public.posts where id=new.post_id and deleted_at is null;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=new.user_id;
  perform private.emit_notification(v_recipient,new.user_id,'post_reaction','social','New reaction to your post',
    coalesce(v_name,'Someone')||' reacted to your post','post',new.post_id,'/post/'||new.post_id,
    'post_reaction:'||new.post_id||':'||new.user_id::text,jsonb_build_object('post_id',new.post_id,'reaction_type',new.reaction_type));
  return new;
end;
$$;
revoke all on function private.notify_post_reaction() from public,anon,authenticated;
drop trigger if exists post_reactions_create_notification on public.post_reactions;
create trigger post_reactions_create_notification after insert on public.post_reactions
for each row execute function private.notify_post_reaction();

create or replace function private.notify_post_mention()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_actor uuid; v_name text;
begin
  select author_id into v_actor from public.posts where id=new.post_id;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=v_actor;
  perform private.emit_notification(new.mentioned_user_id,v_actor,'post_mention','mentions','You were mentioned in a post',
    coalesce(v_name,'Someone')||' mentioned you in a post','post',new.post_id,'/post/'||new.post_id,
    'post_mention:'||new.id,jsonb_build_object('post_id',new.post_id));
  return new;
end;
$$;
revoke all on function private.notify_post_mention() from public,anon,authenticated;
drop trigger if exists post_mentions_create_notification on public.post_mentions;
create trigger post_mentions_create_notification after insert on public.post_mentions
for each row execute function private.notify_post_mention();

create or replace function private.notify_comment_mention()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_actor uuid; v_post text; v_name text;
begin
  select author_id,post_id into v_actor,v_post from public.post_comments where id=new.comment_id;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=v_actor;
  perform private.emit_notification(new.mentioned_user_id,v_actor,'comment_mention','mentions','You were mentioned in a comment',
    coalesce(v_name,'Someone')||' mentioned you in a comment','post',v_post,
    case when v_post is null then null else '/post/'||v_post end,
    'comment_mention:'||new.id,jsonb_build_object('post_id',v_post,'comment_id',new.comment_id));
  return new;
end;
$$;
revoke all on function private.notify_comment_mention() from public,anon,authenticated;
drop trigger if exists comment_mentions_create_notification on public.comment_mentions;
create trigger comment_mentions_create_notification after insert on public.comment_mentions
for each row execute function private.notify_comment_mention();

create or replace function private.notify_post_share()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_recipient uuid; v_name text;
begin
  select author_id into v_recipient from public.posts where id=new.post_id and deleted_at is null;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_name from public.users where id=new.user_id;
  perform private.emit_notification(v_recipient,new.user_id,'post_share','social','Your post was shared',
    coalesce(v_name,'Someone')||' shared your post','post',new.post_id,'/post/'||new.post_id,
    'post_share:'||new.id,jsonb_build_object('post_id',new.post_id,'share_id',new.id));
  return new;
end;
$$;
revoke all on function private.notify_post_share() from public,anon,authenticated;
drop trigger if exists post_shares_create_notification on public.post_shares;
create trigger post_shares_create_notification after insert on public.post_shares
for each row execute function private.notify_post_share();

create or replace function private.notify_order_change()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_status text; v_id text; v_kind text; v_body text;
begin
  v_id:=new.id::text;
  if tg_op='INSERT' then
    v_status:=coalesce(new.escrow_status,'created'); v_kind:='order_created'; v_body:='A new order has been placed.';
  else
    if old.escrow_status is not distinct from new.escrow_status then return new; end if;
    v_status:=coalesce(new.escrow_status,'updated'); v_kind:='order_status'; v_body:='Your order status is now '||v_status||'.';
  end if;
  perform private.emit_notification(new.seller_id,null,v_kind,'orders',
    case when tg_op='INSERT' then 'New order received' else 'Order status updated' end,v_body,
    'order',v_id,null,tg_table_name||':'||v_id||':'||v_status||':seller',
    jsonb_build_object('order_id',v_id,'status',v_status,'side','seller'));
  perform private.emit_notification(new.buyer_id,null,v_kind,'orders',
    case when tg_op='INSERT' then 'Order placed' else 'Order status updated' end,v_body,
    'order',v_id,null,tg_table_name||':'||v_id||':'||v_status||':buyer',
    jsonb_build_object('order_id',v_id,'status',v_status,'side','buyer'));
  return new;
end;
$$;
revoke all on function private.notify_order_change() from public,anon,authenticated;
drop trigger if exists orders_create_notification on public.orders;
create trigger orders_create_notification after insert or update of escrow_status on public.orders
for each row execute function private.notify_order_change();
drop trigger if exists service_orders_create_notification on public.service_orders;
create trigger service_orders_create_notification after insert or update of escrow_status on public.service_orders
for each row execute function private.notify_order_change();

create or replace function private.notify_marketplace_favorite()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_seller uuid; v_title text; v_actor text;
begin
  select seller_id,title into v_seller,v_title from public.marketplace_listings
  where id=new.listing_id and deleted_at is null;
  select coalesce(nullif(display_name,''),'@'||username,'Someone') into v_actor
  from public.users where id=new.user_id;
  perform private.emit_notification(v_seller,new.user_id,'listing_favorite','marketplace','Your listing was saved',
    coalesce(v_actor,'Someone')||' saved your listing "'||left(coalesce(v_title,'listing'),100)||'"',
    'listing',new.listing_id::text,'/listing/'||new.listing_id::text,
    'listing_favorite:'||new.listing_id::text||':'||new.user_id::text,
    jsonb_build_object('listing_id',new.listing_id));
  return new;
end;
$$;
revoke all on function private.notify_marketplace_favorite() from public,anon,authenticated;
drop trigger if exists marketplace_favorites_create_notification on public.marketplace_favorites;
create trigger marketplace_favorites_create_notification after insert on public.marketplace_favorites
for each row execute function private.notify_marketplace_favorite();

create or replace function private.notify_wallet_balance_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.available_funds is not distinct from old.available_funds then return new; end if;
  perform private.emit_notification(new.user_id,null,'wallet_balance_changed','financial','Wallet balance updated',
    'Your available wallet balance has changed. Open your wallet for details.',
    'wallet',new.user_id::text,'/wallet',
    'wallet_balance:'||new.user_id::text||':'||new.updated_at::text,
    jsonb_build_object('updated_at',new.updated_at));
  return new;
end;
$$;
revoke all on function private.notify_wallet_balance_change() from public,anon,authenticated;
drop trigger if exists wallets_create_notification on public.wallets;
create trigger wallets_create_notification after update of available_funds on public.wallets
for each row execute function private.notify_wallet_balance_change();

create or replace function private.notify_listing_moderation_change()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text; v_body text; v_status text;
begin
  if new.moderation_status is not distinct from old.moderation_status then return new; end if;
  v_status:=coalesce(new.moderation_status,'updated');
  if v_status='approved' then
    v_title:='Your listing is approved'; v_body:='Your marketplace listing is now approved and can be shown to buyers.';
  elsif v_status in ('rejected','blocked','removed') then
    v_title:='Your listing needs attention'; v_body:='Your marketplace listing was not approved. Review the listing details and moderation feedback.';
  else
    v_title:='Listing status updated'; v_body:='Your marketplace listing status is now '||v_status||'.';
  end if;
  perform private.emit_notification(new.seller_id,null,'listing_moderation_status','marketplace',v_title,v_body,
    'listing',new.id::text,'/listing/'||new.id::text,
    'listing_moderation:'||new.id::text||':'||v_status,
    jsonb_build_object('listing_id',new.id,'moderation_status',v_status));
  return new;
end;
$$;
revoke all on function private.notify_listing_moderation_change() from public,anon,authenticated;
drop trigger if exists marketplace_listings_moderation_notification on public.marketplace_listings;
create trigger marketplace_listings_moderation_notification after update of moderation_status on public.marketplace_listings
for each row execute function private.notify_listing_moderation_change();
