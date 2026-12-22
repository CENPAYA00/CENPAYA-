import type { SupabaseDatabase } from "./supabase-db.js";
import type { Env, User } from "./types.js";
import { uuid } from "./security.js";

type Context={path:string;method:string;user:User|null};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const fail=(message:string,status=400)=>json({success:false,error:message},status);
const ok=(data:unknown,status=200)=>json({success:true,data:{ok:true,...(data as object)}},status);
const ACTIVE_TEAM_ROLES=["super_admin"];
const isAdmin=(u:User|null)=>!!u&&u.role==="super_admin";
async function isTeam(db:SupabaseDatabase,id:string){
 const row=await db.prepare("SELECT role FROM users WHERE id=? AND banned=0 AND deleted_at IS NULL").bind(id).first<{role:string}>();
 if(row&&ACTIVE_TEAM_ROLES.includes(row.role))return true;
 const team=await db.prepare("SELECT 1 AS yes FROM team_workspace_members WHERE user_id=? AND status='active'").bind(id).first().catch(()=>null);
 if(team)return true;
 const staff=await db.prepare("SELECT 1 AS yes FROM staff_workspace_members WHERE user_id=? AND is_active=1").bind(id).first().catch(()=>null);
 return !!staff;
}
async function canUseChat(db:SupabaseDatabase,id:string){const row=await db.prepare("SELECT role FROM users WHERE id=? AND banned=0 AND deleted_at IS NULL").bind(id).first<{role:string}>();return !!row&&(ACTIVE_TEAM_ROLES.includes(row.role)||await isTeam(db,id));}
async function ensureGeneralRoom(db:SupabaseDatabase,actor:string){
 let room=await db.prepare("SELECT id FROM team_chat_conversations WHERE conversation_type='general' AND is_archived=0 LIMIT 1").first<{id:string}>();
 if(!room){
  const id=uuid();
  await db.prepare("INSERT OR IGNORE INTO team_chat_conversations(id,conversation_type,title,created_by_user_id) VALUES(?,'general','General Team Room',?)").bind(id,actor).run();
  room=await db.prepare("SELECT id FROM team_chat_conversations WHERE conversation_type='general' AND is_archived=0 LIMIT 1").first<{id:string}>();
 }
 if(!room)return null;
 await db.prepare(`INSERT OR IGNORE INTO team_chat_members(conversation_id,user_id,added_by_user_id)
 SELECT ?,u.id,? FROM users u
 WHERE u.banned=0 AND u.deleted_at IS NULL AND (
  u.role IN ('super_admin')
  OR EXISTS(SELECT 1 FROM team_workspace_members tw WHERE tw.user_id=u.id AND tw.status='active')
  OR EXISTS(SELECT 1 FROM staff_workspace_members sw WHERE sw.user_id=u.id AND sw.is_active=1)
 )`).bind(room.id,actor).run();
 return room.id;
}
async function memberOf(db:SupabaseDatabase,conversationId:string,userId:string){
 return !!(await db.prepare("SELECT 1 AS yes FROM team_chat_members WHERE conversation_id=? AND user_id=?").bind(conversationId,userId).first());
}
export async function handleTeamWorkspaceRoutes(request:Request,env:Env,{path,method,user}:Context):Promise<Response|null>{
 if(path.startsWith("/api/team/chat/")||path==="/api/team/workspace/profile"){
  if(!user)return fail("Authentication required",401);
 }
 if(path==="/api/team/workspace/profile"&&method==="GET"){
  const admin=ACTIVE_TEAM_ROLES.includes(user!.role)&&["owner","super_admin"].includes(user!.role);
  if(admin)return ok({role:user!.role,title:user!.role==="owner"?"Owner":"Super Admin",permissions:[]});
  const appointment=await env.DB.prepare("SELECT workspace_role,appointment_title,responsibilities_json,permissions_json,supervisor_user_id,status FROM team_workspace_members WHERE user_id=? AND status='active'").bind(user!.id).first<any>().catch(()=>null);
  if(appointment){
   let permissions:string[]=[];let responsibilities:string[]=[];
   try{permissions=JSON.parse(appointment.permissions_json||"[]");}catch{}
   try{responsibilities=JSON.parse(appointment.responsibilities_json||"[]");}catch{}
   return ok({role:appointment.workspace_role,title:appointment.appointment_title,permissions,responsibilities,supervisor_user_id:appointment.supervisor_user_id,appointment_status:appointment.status});
  }
  const staff=await env.DB.prepare("SELECT 1 AS active FROM staff_workspace_members WHERE user_id=? AND is_active=1").bind(user!.id).first().catch(()=>null);
  if(staff)return ok({role:"staff_member",title:"Staff Member",permissions:[],appointment_status:"active"});
  // Vice Admin and Support Agent access requires an active workspace appointment.
  // A role value on the account alone must not silently create panel access.
  return fail("No active team workspace appointment",403);
 }
 if(path==="/api/team/chat/conversations"&&method==="GET"){
  if(!(await canUseChat(env.DB,user!.id)))return fail("Team membership required",403);
  const generalId=await ensureGeneralRoom(env.DB,user!.id);
  const rows=await env.DB.prepare(`SELECT c.id,c.conversation_type AS type,c.title,
   (SELECT body FROM team_chat_messages m WHERE m.conversation_id=c.id AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 1) AS last_message
   FROM team_chat_conversations c JOIN team_chat_members cm ON cm.conversation_id=c.id
   WHERE cm.user_id=? AND c.is_archived=0 ORDER BY c.created_at DESC`).bind(user!.id).all();
  return ok({conversations:rows.results||[],general_conversation_id:generalId});
 }
 if(path==="/api/team/chat/members"&&method==="GET"){
  if(!(await canUseChat(env.DB,user!.id)))return fail("Team membership required",403);
  await ensureGeneralRoom(env.DB,user!.id);
  const rows=await env.DB.prepare(`SELECT u.id,u.username,u.role
   FROM users u WHERE u.banned=0 AND u.deleted_at IS NULL AND (
    u.role IN ('super_admin')
    OR EXISTS(SELECT 1 FROM team_workspace_members tw WHERE tw.user_id=u.id AND tw.status='active')
    OR EXISTS(SELECT 1 FROM staff_workspace_members sw WHERE sw.user_id=u.id AND sw.is_active=1)
   ) ORDER BY u.username LIMIT 300`).all();
  return ok({members:rows.results||[]});
 }
 if(path==="/api/team/chat/conversations"&&method==="POST"){
  if(!(await canUseChat(env.DB,user!.id)))return fail("Team membership required",403);
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
  const type=body?.type;
  const title=typeof body?.title==="string"?body.title.trim():"";
  const recipients=Array.isArray(body?.member_ids)?body.member_ids.filter((x):x is string=>typeof x==="string"):[];
  if(!body||Object.keys(body).some(k=>!["type","title","member_ids"].includes(k))||!["direct","group","announcement"].includes(String(type))||recipients.length>30||new Set(recipients).size!==recipients.length)return fail("Invalid conversation details");
  if(type==="direct"&&recipients.length!==1)return fail("A direct message requires one recipient");
  if(type==="announcement"&&!isAdmin(user))return fail("Only Super Admin can create announcements",403);
  if(type==="group"&&!isAdmin(user)){
   const appointment=await env.DB.prepare("SELECT permissions_json FROM team_workspace_members WHERE user_id=? AND status='active'").bind(user!.id).first<{permissions_json:string}>().catch(()=>null);
   let permissions:string[]=[];try{permissions=JSON.parse(appointment?.permissions_json||"[]");}catch{}
   if(!permissions.includes("can_manage_team_communications"))return fail("Team communication management permission required",403);
  }
  const id=uuid(),all=[...new Set([user!.id,...recipients])];
  for(const recipient of all)if(!(await canUseChat(env.DB,recipient)))return fail("Every participant must be an active team member",403);
  await env.DB.prepare("INSERT INTO team_chat_conversations(id,conversation_type,title,created_by_user_id) VALUES(?,?,?,?)")
   .bind(id,type,type==="direct"?"Direct message":title.slice(0,120)||"Team discussion",user!.id).run();
  for(const member of all)await env.DB.prepare("INSERT INTO team_chat_members(conversation_id,user_id,added_by_user_id) VALUES(?,?,?)").bind(id,member,user!.id).run();
  return ok({conversation_id:id},201);
 }
 const messagesMatch=path.match(/^\/api\/team\/chat\/conversations\/([0-9a-f-]{36})\/messages$/i);
 if(messagesMatch&&method==="GET"){
  if(!(await canUseChat(env.DB,user!.id))||!(await memberOf(env.DB,messagesMatch[1],user!.id)))return fail("Active team membership and conversation membership required",403);
  const rows=await env.DB.prepare(`SELECT m.id,m.body,m.attachment_url,m.created_at,u.username AS sender_name
   FROM team_chat_messages m JOIN users u ON u.id=m.sender_user_id
   WHERE m.conversation_id=? AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 100`).bind(messagesMatch[1]).all();
  await env.DB.prepare("UPDATE team_chat_members SET last_read_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE conversation_id=? AND user_id=?").bind(messagesMatch[1],user!.id).run();
  return ok({messages:(rows.results||[]).reverse()});
 }
 if(messagesMatch&&method==="POST"){
  if(!(await canUseChat(env.DB,user!.id))||!(await memberOf(env.DB,messagesMatch[1],user!.id)))return fail("Active team membership and conversation membership required",403);
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
  const message=typeof body?.body==="string"?body.body.trim():"";
  const attachment=typeof body?.attachment_url==="string"?body.attachment_url.trim():"";
  if(!body||Object.keys(body).some(k=>!["body","attachment_url"].includes(k))||message.length<1||message.length>10000||attachment.length>2048||(attachment&&!/^https:\/\//i.test(attachment)))return fail("Invalid message");
  const id=uuid();
  await env.DB.prepare("INSERT INTO team_chat_messages(id,conversation_id,sender_user_id,body,attachment_url) VALUES(?,?,?,?,?)").bind(id,messagesMatch[1],user!.id,message,attachment||null).run();
  return ok({message_id:id},201);
 }
 return null;
}
