-- Independent email and SMS OTP lifecycle owned by workers/cenpaya-auth.
-- Supabase Auth remains the account/password/session authority; this table is not a client API.
create table if not exists public.auth_verification_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('email_signup','phone_change')),
  destination text not null,
  code_hash text not null check (length(code_hash) = 64),
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists auth_verification_challenges_lookup_idx
  on public.auth_verification_challenges (purpose, lower(destination), created_at desc);
create index if not exists auth_verification_challenges_user_idx
  on public.auth_verification_challenges (user_id, purpose, created_at desc);
alter table public.auth_verification_challenges enable row level security;
revoke all on public.auth_verification_challenges from public, anon, authenticated;
grant all on public.auth_verification_challenges to service_role;

create or replace function public.get_auth_verification_user(p_purpose text, p_destination text)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare v_user_id uuid;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then raise exception 'forbidden'; end if;
  select user_id into v_user_id
  from public.auth_verification_challenges
  where purpose = p_purpose and lower(destination) = lower(p_destination)
  order by created_at desc limit 1;
  return v_user_id;
end;
$$;

create or replace function public.issue_auth_verification_challenge(
  p_user_id uuid, p_purpose text, p_destination text, p_code_hash text, p_expires_at timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then raise exception 'forbidden'; end if;
  if p_purpose not in ('email_signup','phone_change')
     or length(coalesce(p_code_hash,'')) <> 64
     or p_expires_at <= now() or p_expires_at > now() + interval '10 minutes' then
    raise exception 'invalid challenge';
  end if;
  update public.auth_verification_challenges
    set consumed_at = coalesce(consumed_at, now())
    where user_id = p_user_id and purpose = p_purpose and consumed_at is null;
  insert into public.auth_verification_challenges(user_id,purpose,destination,code_hash,expires_at)
    values(p_user_id,p_purpose,p_destination,p_code_hash,p_expires_at);
  return jsonb_build_object('ok',true);
end;
$$;

create or replace function public.verify_auth_verification_challenge(
  p_user_id uuid, p_purpose text, p_destination text, p_code_hash text
) returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare v public.auth_verification_challenges%rowtype;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then raise exception 'forbidden'; end if;
  select * into v
  from public.auth_verification_challenges
  where user_id = p_user_id and purpose = p_purpose
    and lower(destination) = lower(p_destination)
    and consumed_at is null
  order by created_at desc
  limit 1 for update;
  if not found then return jsonb_build_object('valid',false,'reason','missing_or_used'); end if;
  if v.expires_at <= now() then
    update public.auth_verification_challenges set consumed_at=now() where id=v.id;
    return jsonb_build_object('valid',false,'reason','expired');
  end if;
  if v.attempts >= v.max_attempts then
    update public.auth_verification_challenges set consumed_at=now() where id=v.id;
    return jsonb_build_object('valid',false,'reason','too_many_attempts');
  end if;
  if v.code_hash = p_code_hash then
    update public.auth_verification_challenges set consumed_at=now() where id=v.id;
    return jsonb_build_object('valid',true);
  end if;
  update public.auth_verification_challenges
    set attempts=attempts+1,
        consumed_at=case when attempts+1 >= max_attempts then now() else null end
    where id=v.id;
  return jsonb_build_object('valid',false,'reason','invalid_code','attempts_remaining',greatest(v.max_attempts-v.attempts-1,0));
end;
$$;

create or replace function public.invalidate_auth_verification_challenge(
  p_user_id uuid, p_purpose text, p_destination text
) returns boolean
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then raise exception 'forbidden'; end if;
  update public.auth_verification_challenges
    set consumed_at=coalesce(consumed_at,now())
    where user_id=p_user_id and purpose=p_purpose
      and lower(destination)=lower(p_destination) and consumed_at is null;
  return true;
end;
$$;

revoke all on function public.get_auth_verification_user(text,text) from public, anon, authenticated;
revoke all on function public.issue_auth_verification_challenge(uuid,text,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.verify_auth_verification_challenge(uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.invalidate_auth_verification_challenge(uuid,text,text) from public, anon, authenticated;
grant execute on function public.get_auth_verification_user(text,text) to service_role;
grant execute on function public.issue_auth_verification_challenge(uuid,text,text,text,timestamptz) to service_role;
grant execute on function public.verify_auth_verification_challenge(uuid,text,text,text) to service_role;
grant execute on function public.invalidate_auth_verification_challenge(uuid,text,text) to service_role;
