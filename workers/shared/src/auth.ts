import type { SupabaseDatabase } from "./supabase-db.js";
import type { Env, User } from "./types.js";
import { digest, hmac, uuid } from "./security.js";

const NOW = "now()";

export async function readUser(db:SupabaseDatabase,id:string):Promise<User|null>{
  return db.prepare("SELECT id,username,display_name,email,phone,email_verified,is_phone_verified AS phone_verified,is_premium,role,account_status,banned,onboarding_completed FROM users WHERE id=? AND deleted_at IS NULL").bind(id).first<User>();
}
async function userForSessionToken(token:string,env:Env):Promise<User|null>{
  if(token.length<32||token.length>256)return null;
  const hash=await digest(token);
  const row=await env.DB.prepare(`SELECT u.id FROM user_sessions s JOIN users u ON u.id=s.user_id
    WHERE s.session_token_hash=? AND s.status='active' AND s.expires_at>${NOW}
    AND u.account_status='active' AND u.banned=false AND u.deleted_at IS NULL`).bind(hash).first<{id:string}>();
  return row?readUser(env.DB,row.id):null;
}
export async function auth(request:Request,env:Env):Promise<User|null>{
  const bearer=(request.headers.get("Authorization")||"").match(/^Bearer\s+(.+)$/i)?.[1];
  const cookie=(request.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith("cenpaya_session="))?.slice("cenpaya_session=".length);
  if(bearer){const user=await userForSessionToken(bearer,env);if(user)return user;}
  if(!cookie)return null;
  try{return await userForSessionToken(decodeURIComponent(cookie),env);}
  catch{return null;}
}
export async function rateLimit(env:Env,key:string,max:number,windowSeconds:number):Promise<boolean>{
  if(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN){
    try{
      const script="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
      const response=await fetch(env.UPSTASH_REDIS_REST_URL,{method:"POST",headers:{Authorization:"Bearer "+env.UPSTASH_REDIS_REST_TOKEN,"Content-Type":"application/json"},body:JSON.stringify(["EVAL",script,"1","cenpaya:rl:"+key,String(windowSeconds)])});
      if(response.ok){const result=await response.json() as {result?:number};if(typeof result.result==="number")return result.result<=max;}
    }catch{ /* Redis is optional; Supabase remains the fallback limiter. */ }
  }
  const now=Math.floor(Date.now()/1000), window=Math.floor(now/windowSeconds)*windowSeconds;
  // RETURNING makes the increment and limit decision use the same atomic write;
  // a separate SELECT could observe another request's later count under load.
  const row=await env.DB.prepare("INSERT INTO rate_limits(key,window_start,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN rate_limits.window_start=excluded.window_start THEN rate_limits.count+1 ELSE 1 END RETURNING count")
    .bind(key,window).first<{count:number}>();
  return (row?.count||0)<=max;
}
export function safeUser(u:User){return {id:u.id,username:u.username,display_name:u.display_name,email:u.email,phone:u.phone,email_verified:!!u.email_verified,phone_verified:!!u.phone_verified,is_phone_verified:!!u.phone_verified,is_premium:!!u.is_premium,is_subscribed:!!u.is_premium,role:u.role,onboarding_completed:!!u.onboarding_completed};}
