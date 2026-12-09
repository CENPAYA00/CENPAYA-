-- Extend the independent CenPaya Auth challenge ledger to password recovery.
alter table public.auth_verification_challenges
  drop constraint if exists auth_verification_challenges_purpose_check;
alter table public.auth_verification_challenges
  add constraint auth_verification_challenges_purpose_check
  check (purpose in ('email_signup','phone_change','password_reset'));

create or replace function public.issue_auth_verification_challenge(
  p_user_id uuid, p_purpose text, p_destination text, p_code_hash text, p_expires_at timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then raise exception 'forbidden'; end if;
  if p_purpose not in ('email_signup','phone_change','password_reset')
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
revoke all on function public.issue_auth_verification_challenge(uuid,text,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.issue_auth_verification_challenge(uuid,text,text,text,timestamptz) to service_role;
