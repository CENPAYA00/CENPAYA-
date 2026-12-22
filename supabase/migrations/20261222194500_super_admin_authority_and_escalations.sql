create or replace function public.role_rank(p_role text)
returns integer language sql immutable
set search_path=pg_catalog,public,extensions,pg_temp
as $function$
 select case p_role
  when 'super_admin' then 100
  when 'vice_admin' then 65
  when 'support_agent' then 50
  when 'staff_member' then 40
  when 'user' then 10
  else 0
 end;
$function$;

-- Super Admin inherits the former Owner-only ability to edit Vice Admin appointments.
create or replace function public.admin_update_team_appointment(
 p_invitation_id uuid,p_title text,p_department text,p_supervisor_id uuid default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $function$
declare v_uid uuid:=auth.uid(); v_inv public.staff_invitations%rowtype; v_role text;
begin
 if v_uid is null then return jsonb_build_object('ok',false,'error','not authenticated'); end if;
 select role into v_role from public.users where id=v_uid and banned=false and coalesce(is_deactivated,false)=false;
 select * into v_inv from public.staff_invitations where id=p_invitation_id and appointment_status='active' for update;
 if v_inv.id is null then return jsonb_build_object('ok',false,'error','active appointment not found'); end if;
 if v_inv.role='vice_admin' and v_role<>'super_admin' then return jsonb_build_object('ok',false,'error','only Super Admin can change Vice Admin appointment details'); end if;
 if v_role<>'super_admin' and not (
   (v_inv.role='support_agent' and exists(select 1 from public.staff_invitations where accepted_by=v_uid and appointment_status='active' and permissions ? 'can_manage_support_agents'))
   or (v_inv.role='staff_member' and exists(select 1 from public.staff_invitations where accepted_by=v_uid and appointment_status='active' and permissions ? 'can_manage_staff'))
 ) then return jsonb_build_object('ok',false,'error','appointment management permission required'); end if;
 if p_title is null or char_length(trim(p_title)) not between 2 and 100 then return jsonb_build_object('ok',false,'error','title must be 2-100 characters'); end if;
 if p_department is not null and char_length(trim(p_department))>100 then return jsonb_build_object('ok',false,'error','department too long'); end if;
 if p_supervisor_id is not null and not exists(
  select 1 from public.users u where u.id=p_supervisor_id and u.banned=false and coalesce(u.is_deactivated,false)=false and
   (u.role in ('super_admin','vice_admin')
    or exists(select 1 from public.staff_invitations si where si.accepted_by=u.id and si.role='vice_admin' and si.appointment_status='active')
    or (v_inv.role='staff_member' and u.role='support_agent' and exists(select 1 from public.staff_invitations si where si.accepted_by=u.id and si.role='support_agent' and si.appointment_status='active' and si.permissions ? 'can_supervise_staff')))
 ) then return jsonb_build_object('ok',false,'error','supervisor must be an active authorized team supervisor'); end if;
 update public.staff_invitations set official_title=trim(p_title),department=nullif(trim(p_department),''),supervisor_id=p_supervisor_id,updated_at=now() where id=v_inv.id;
 insert into public.admin_audit_log(actor_id,action,target_user_id,target_table,target_id,old_value,new_value)
 values(v_uid,'team_appointment_details_updated',v_inv.accepted_by,'staff_invitations',v_inv.id,
  jsonb_build_object('title',v_inv.official_title,'department',v_inv.department,'supervisor_id',v_inv.supervisor_id),
  jsonb_build_object('title',trim(p_title),'department',nullif(trim(p_department),''),'supervisor_id',p_supervisor_id));
 return jsonb_build_object('ok',true);
end;$function$;

create or replace function public.team_raise_escalation(
 p_reason text,p_level text,p_ticket_id uuid default null,p_task_id uuid default null,p_assigned_to uuid default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $function$
declare v_uid uuid:=auth.uid(); v_role text; v_allowed boolean:=false; v_id uuid;
begin
 if v_uid is null then return jsonb_build_object('ok',false,'error','not authenticated'); end if;
 select role into v_role from public.users where id=v_uid and banned=false and coalesce(is_deactivated,false)=false;
 if v_role='super_admin' then v_allowed:=true;
 elsif v_role='support_agent' then
   select exists(select 1 from public.staff_invitations where accepted_by=v_uid and appointment_status='active' and permissions ? 'can_escalate') into v_allowed;
 elsif v_role='staff_member' then
   select exists(select 1 from public.staff_invitations where accepted_by=v_uid and appointment_status='active' and permissions ? 'can_submit_reports') into v_allowed;
 elsif v_role='vice_admin' then
   select exists(select 1 from public.staff_invitations where accepted_by=v_uid and appointment_status='active' and permissions ? 'can_manage_escalations') into v_allowed;
 end if;
 if not v_allowed then return jsonb_build_object('ok',false,'error','escalation permission required'); end if;
 if p_level='owner' then p_level:='super_admin'; end if;
 if p_level is null or p_level not in ('vice_admin','super_admin') or p_reason is null or char_length(trim(p_reason)) not between 5 and 5000 then
   return jsonb_build_object('ok',false,'error','invalid escalation');
 end if;
 if v_role='staff_member' and p_level<>'vice_admin' then return jsonb_build_object('ok',false,'error','Staff Members may escalate only to Vice Admin'); end if;
 if v_role='vice_admin' and p_level<>'super_admin' then return jsonb_build_object('ok',false,'error','Vice Admin escalations must go to Super Admin'); end if;
 if p_ticket_id is not null and not exists(select 1 from public.platform_tickets where id=p_ticket_id) then return jsonb_build_object('ok',false,'error','ticket not found'); end if;
 if p_task_id is not null and not exists(select 1 from public.team_tasks where id=p_task_id) then return jsonb_build_object('ok',false,'error','task not found'); end if;
 if p_task_id is not null and v_role='staff_member' and not exists(select 1 from public.team_tasks where id=p_task_id and assigned_to=v_uid) then return jsonb_build_object('ok',false,'error','you may escalate only your own assigned task'); end if;
 if p_task_id is not null and v_role='support_agent' and not exists(select 1 from public.team_tasks where id=p_task_id and (assigned_to=v_uid or supervisor_id=v_uid)) then return jsonb_build_object('ok',false,'error','task is outside your supervision scope'); end if;
 if p_ticket_id is not null and v_role='staff_member' then return jsonb_build_object('ok',false,'error','Staff Members must escalate through their assigned task or supervisor'); end if;
 if p_ticket_id is not null and v_role='support_agent' and not exists(select 1 from public.platform_tickets where id=p_ticket_id and (assigned_agent_id is null or assigned_agent_id=v_uid)) then return jsonb_build_object('ok',false,'error','ticket is outside your support assignment'); end if;
 insert into public.team_escalations(ticket_id,task_id,raised_by,assigned_to,escalation_level,reason) values(p_ticket_id,p_task_id,v_uid,p_assigned_to,p_level,trim(p_reason)) returning id into v_id;
 insert into public.admin_audit_log(actor_id,action,target_table,target_id,new_value) values(v_uid,'team_escalation_created','team_escalations',v_id,jsonb_build_object('level',p_level,'ticket_id',p_ticket_id,'task_id',p_task_id));
 return jsonb_build_object('ok',true,'escalation_id',v_id);
end;$function$;

create or replace function public.notify_team_escalation()
returns trigger language plpgsql security definer set search_path=public,pg_temp
as $function$
begin
 if new.assigned_to is not null and public.is_active_team_member(new.assigned_to) then
  insert into public.team_notifications(recipient_id,event_type,title,body,entity_type,entity_id)
  values(new.assigned_to,'escalation','New escalation',left(new.reason,240),'team_escalation',new.id);
 else
  insert into public.team_notifications(recipient_id,event_type,title,body,entity_type,entity_id)
  select u.id,'escalation','New '||replace(new.escalation_level,'_',' ')||' escalation',left(new.reason,240),'team_escalation',new.id
  from public.users u
  where ((new.escalation_level='vice_admin' and u.role='vice_admin')
     or (new.escalation_level='super_admin' and u.role='super_admin'))
     and public.is_active_team_member(u.id);
 end if;
 return new;
end;$function$;

update public.team_escalations set escalation_level='super_admin' where escalation_level='owner';
alter table public.team_escalations drop constraint if exists team_escalations_escalation_level_check;
alter table public.team_escalations add constraint team_escalations_escalation_level_check
 check (escalation_level = any (array['vice_admin','super_admin']::text[]));

create or replace function public.owner_add_super_admin(p_user_id uuid)
returns jsonb language sql security definer set search_path=public
as $$ select jsonb_build_object('ok',false,'error','There is one Super Admin role only; another Super Admin cannot be created.'); $$;

create or replace function public.owner_remove_super_admin(p_user_id uuid)
returns jsonb language sql security definer set search_path=public
as $$ select jsonb_build_object('ok',false,'error','The sole Super Admin cannot be removed or demoted.'); $$;
