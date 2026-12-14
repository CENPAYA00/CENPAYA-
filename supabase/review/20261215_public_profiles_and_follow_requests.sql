-- CenPaya: reviewable RLS/API exposure changes for direct Supabase frontend access.
-- READ THIS BEFORE RUNNING:
--   1. This file is a proposed migration only; it has NOT been executed against Supabase.
--   2. Review the public-profile projection and the recipient-only pending-request delete rule.
--   3. Apply manually in Supabase SQL Editor only after approval.
--   4. No tables are created or altered by this script.

begin;

-- Replace the existing api.public_profiles view with a strictly limited projection
-- from public.users. The view owner (postgres) reads the base table, while callers
-- can see only active, non-banned, non-deactivated accounts that chose public visibility.
-- Do not grant browser roles access to api.users or public.users for general profile lookup.
create or replace view api.public_profiles
with (security_barrier = true, security_invoker = false)
as
select
  u.id,
  u.username,
  u.display_name,
  u.avatar_url,
  u.cover_url,
  u.bio,
  u.country_iso as country_code,
  u.location_city,
  u.is_premium,
  u.followers_count,
  u.sales_count,
  u.reputation_score,
  u.created_at
from public.users as u
where u.banned = false
  and u.account_status = 'active'
  and coalesce(u.is_deactivated, false) = false
  and u.deleted_at is null
  and u.profile_visibility = 'public';

-- Expose only the safe projection to browser roles.
grant usage on schema api to anon, authenticated;
revoke all on api.public_profiles from public;
grant select on api.public_profiles to anon, authenticated;

-- The current Follow screen's Ignore action issues DELETE for a received request.
-- Existing policies permit recipients to SELECT/UPDATE requests but do not permit
-- DELETE. Restrict deletion to the recipient and pending requests only.
drop policy if exists friend_requests_ignore_pending on public.friend_requests;
create policy friend_requests_ignore_pending
  on public.friend_requests
  for delete
  to authenticated
  using (
    recipient_id = (select auth.uid())
    and status = 'pending'
  );

-- Verification queries (run after applying):
-- select * from api.public_profiles limit 5;
-- select policyname, cmd, roles, qual
-- from pg_policies
-- where schemaname = 'public'
--   and tablename = 'friend_requests'
-- order by policyname;

commit;
