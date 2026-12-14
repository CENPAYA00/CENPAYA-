begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.can_record_boost_campaign_event(
  p_campaign_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_user_id = auth.uid()
    and exists (
      select 1
      from public.boost_campaigns c
      join public.listings l on l.id = c.listing_id
      where c.id = p_campaign_id
        and c.status = 'active'
        and c.starts_at <= now()
        and c.ends_at > now()
        and c.owner_user_id <> p_user_id
        and l.status = 'active'
        and l.moderation_status = 'approved'
        and l.removed_at is null
        and coalesce(l.is_active, true) = true
    );
$function$;

revoke all on function private.can_record_boost_campaign_event(uuid, uuid) from public, anon, authenticated;
grant execute on function private.can_record_boost_campaign_event(uuid, uuid) to authenticated;

drop policy if exists boost_campaigns_owner_select on public.boost_campaigns;
create policy boost_campaigns_owner_select
  on public.boost_campaigns for select to authenticated
  using (owner_user_id = (select auth.uid()));

drop policy if exists boost_campaigns_owner_update on public.boost_campaigns;
create policy boost_campaigns_owner_update
  on public.boost_campaigns for update to authenticated
  using (owner_user_id = (select auth.uid()) and status in ('active', 'paused') and ends_at > now())
  with check (owner_user_id = (select auth.uid()) and status in ('active', 'paused') and ends_at > now());

drop policy if exists boost_campaign_events_owner_select on public.boost_campaign_events;
create policy boost_campaign_events_owner_select
  on public.boost_campaign_events for select to authenticated
  using (exists (
    select 1 from public.boost_campaigns c
    where c.id = campaign_id and c.owner_user_id = (select auth.uid())
  ));

drop policy if exists boost_campaign_events_eligible_insert on public.boost_campaign_events;
create policy boost_campaign_events_eligible_insert
  on public.boost_campaign_events for insert to authenticated
  with check (private.can_record_boost_campaign_event(campaign_id, user_id));

grant select, update on public.boost_campaigns to authenticated;
grant select, insert on public.boost_campaign_events to authenticated;

commit;
