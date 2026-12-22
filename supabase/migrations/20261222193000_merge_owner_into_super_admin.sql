begin;

-- Merge the former Owner role into the single canonical Super Admin role.
-- This migration is intentionally atomic and preserves the existing protected account.
alter table public.users disable trigger trg_enforce_single_owner;
alter table public.users disable trigger trg_prevent_role_change;
alter table public.users disable trigger trg_protect_owner;
alter table public.admin_permissions disable trigger trg_protect_owner_permission;

do $$
declare
  v_id uuid;
  v_email text;
  v_count integer;
begin
  select id,email into v_id,v_email
  from public.users
  where lower(email)='amadousenvite@gmail.com'
  for update;

  if v_id is null or v_email <> 'amadousenvite@gmail.com' then
    raise exception 'Expected Super Admin account identity check failed';
  end if;

  select count(*) into v_count from public.users where role in ('owner','super_admin');
  if v_count <> 1 then
    raise exception 'Expected exactly one top-level account; found %',v_count;
  end if;

  perform set_config('app.role_change_authorized','true',true);
  update public.users set role='super_admin' where id=v_id;
  perform set_config('app.role_change_authorized','false',true);

  update public.admin_permissions set permission_key='super_admin'
   where permission_key='owner';
end $$;

alter table public.users drop constraint if exists users_role_check;
alter table public.users add constraint users_role_check
 check (role = any (array['user','support_agent','staff_member','moderator','admin','vice_admin','super_admin']));

create or replace function public.enforce_single_owner()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  if new.role='super_admin' and (tg_op='INSERT' or old.role is distinct from 'super_admin') then
    if exists(select 1 from public.users where role='super_admin' and id<>new.id) then
      raise exception 'Only one Super Admin is allowed on CenPaya';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.prevent_user_self_role_change()
returns trigger language plpgsql set search_path=public,extensions,pg_temp
as $$
begin
  if old.role is distinct from new.role
     and current_setting('app.role_change_authorized',true) is distinct from 'true' then
    if old.role='super_admin' then raise exception 'Super Admin role cannot be changed'; end if;
    if new.role='super_admin' then raise exception 'Cannot promote to Super Admin via direct update'; end if;
  end if;
  return new;
end;
$$;

create or replace function public.protect_owner_row()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  if tg_op='DELETE' and old.role='super_admin' then
    raise exception 'The Super Admin account cannot be deleted' using errcode='42501';
  end if;
  if tg_op='UPDATE' and old.role='super_admin' then
    if new.role<>'super_admin' then raise exception 'The Super Admin role cannot be changed' using errcode='42501'; end if;
    if new.banned is distinct from old.banned or new.moderation_state is distinct from old.moderation_state then
      raise exception 'The Super Admin account cannot be banned or suspended' using errcode='42501';
    end if;
  end if;
  return coalesce(new,old);
end;
$$;

create or replace function public.cp_protect_owner_account()
returns trigger language plpgsql set search_path=''
as $$
begin
  if new.is_banned and not coalesce(old.is_banned,false)
     and exists(select 1 from public.admin_permissions p
                where p.user_id=new.user_id and p.permission_key='super_admin' and p.revoked_at is null) then
    raise exception 'The Super Admin account cannot be banned' using errcode='42501';
  end if;
  return new;
end;
$$;

create or replace function public.cp_protect_owner_permission()
returns trigger language plpgsql set search_path=''
as $$
begin
  if old.permission_key='super_admin' and old.revoked_at is null then
    if tg_op='DELETE' then raise exception 'The Super Admin permission cannot be deleted' using errcode='42501'; end if;
    if new.revoked_at is not null or new.permission_key<>'super_admin' or new.user_id<>old.user_id then
      raise exception 'The Super Admin permission cannot be changed' using errcode='42501';
    end if;
  end if;
  return coalesce(new,old);
end;
$$;

-- Keep the legacy helper name as a compatibility alias, not as a separate role.
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(
    select 1 from public.admin_permissions p
    join public.account_controls c on c.user_id=p.user_id
    join public.users u on u.id=p.user_id
    where p.user_id=auth.uid() and p.permission_key='super_admin'
      and p.revoked_at is null and not c.is_banned
      and u.role='super_admin' and coalesce(u.banned,false)=false
  );
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path=''
as $$ select public.is_owner(); $$;

alter table public.users enable trigger trg_enforce_single_owner;
alter table public.users enable trigger trg_prevent_role_change;
alter table public.users enable trigger trg_protect_owner;
alter table public.admin_permissions enable trigger trg_protect_owner_permission;

commit;
