import type { Env } from "./types.js";
import { handleGoogleOAuth } from "./oauth.js";
import { handleSessionExchange } from "./supabase-auth.js";
import { auth } from "./auth.js";
import { handleAuthRoutes } from "./auth-routes.js";
import { handleInternalRoutes } from "./internal.js";
import { handleProfileRoutes } from "./profiles.js";
import { handleMarketplaceRoutes } from "./marketplace.js";
import { handleOrderWorkflowRoutes } from "./order-workflows.js";
import { handleCommunityRoutes } from "./community.js";
import { handleSocialRoutes } from "./social.js";
import { handleMediaRoutes } from "./media.js";
import { handleSearchRoute } from "./search.js";
import { handleVideoRoutes, processVideoQueue } from "./video.js";
import { handleVideoLifecycleRoutes, processVideoLifecycleCleanupQueue, processListingRetentionQueue } from "./video-lifecycle.js";
import { handleAdminRoutes } from "./admin.js";
import { handleEngineeringRoutes } from "./engineering.js";
import { handleAiAssistantRoutes } from "./ai-assistant.js";
import { handleAiIndicatorRoutes } from "./ai-indicator.js";
const D1_MAINTENANCE_INTERVAL_MS = 23 * 60 * 60 * 1000;
const D1_MAINTENANCE_RETRY_MS = 15 * 60 * 1000;

async function runD1MaintenanceIfDue(env: Env): Promise<void> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const retryBefore = new Date(now - D1_MAINTENANCE_RETRY_MS).toISOString();
  const dueBefore = new Date(now - D1_MAINTENANCE_INTERVAL_MS).toISOString();

  // Conditional UPDATE is an atomic claim, preventing overlapping Cron runs.
  const claim = await env.DB.prepare(`
    UPDATE cenpaya_worker_maintenance_state
       SET last_attempt_at = ?1, last_status = 'running',
           last_error = NULL, updated_at = ?1
     WHERE task_key = 'database_keepalive'
       AND (last_attempt_at IS NULL
         OR (last_status = 'failed' AND last_attempt_at <= ?2)
         OR (last_status != 'failed' AND last_attempt_at <= ?3))
  `).bind(nowIso, retryBefore, dueBefore).run();
  if ((claim.meta?.changes ?? 0) < 1) return;

  try {
    await env.DB.prepare("SELECT 1 AS healthy").first();
    const checkedAt = new Date().toISOString();
    await env.DB.prepare(`
      UPDATE cenpaya_worker_maintenance_state
         SET last_success_at = ?1, last_status = 'ok',
             last_error = NULL, updated_at = ?1
       WHERE task_key = 'database_keepalive'
    `).bind(checkedAt).run();
    console.info("scheduled_d1_maintenance_succeeded", JSON.stringify({
      task: "database_keepalive", checkedAt, intervalHours: 23
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "unknown_error";
    await env.DB.prepare(`
      UPDATE cenpaya_worker_maintenance_state
         SET last_status = 'failed', last_error = ?1, updated_at = ?2
       WHERE task_key = 'database_keepalive'
    `).bind(message, new Date().toISOString()).run().catch(() => undefined);
    console.error("scheduled_d1_maintenance_failed", message);
  }
}
const json = (data: unknown, status = 200, extraHeaders: HeadersInit = {}) => {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
};
const fail = (message: string, status = 400) => json({success:false,error:message},status);
const allowedOrigins = (env: Env) => (env.ALLOWED_ORIGINS || "").split(",").map(x=>x.trim()).filter(Boolean);
function cors(request: Request, env: Env): Response | null {
  const origin=request.headers.get("Origin");
  if (origin && !allowedOrigins(env).includes(origin)) return fail("Origin not allowed",403);
  if (request.method==="OPTIONS") {
    if (!origin || !allowedOrigins(env).includes(origin)) return fail("Origin not allowed",403);
    return new Response(null,{status:204,headers:{
      "Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers":"Content-Type,Authorization","Access-Control-Allow-Credentials":"true","Access-Control-Max-Age":"86400","Vary":"Origin"
    }});
  }
  return null;
}
function withCors(response: Response, request: Request, env: Env): Response {
  const origin=request.headers.get("Origin");
  if (!origin || !allowedOrigins(env).includes(origin)) return response;
  const h=new Headers(response.headers); h.set("Access-Control-Allow-Origin",origin); h.set("Access-Control-Allow-Credentials","true"); h.set("Vary","Origin");
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});
}
async function handle(request:Request,env:Env):Promise<Response>{
  const pre=cors(request,env); if(pre)return pre;
  const url=new URL(request.url), path=url.pathname.replace(/\/$/,"")||"/", method=request.method.toUpperCase();
  const exchangeResponse=await handleSessionExchange(request,env,path,method);
  if(exchangeResponse)return exchangeResponse;
  // Supabase owns email/password, Google, email OTP and password-reset authentication.
  // Keep only the existing D1 phone-verification endpoints for the account settings flow.
  if(path.startsWith("/api/auth/") && path!=="/api/auth/verify" && path!=="/api/auth/otp/resend")return fail("Sign-in moved to Supabase.",410);
  const oauthResponse = await handleGoogleOAuth(request,env,url,path,method);
  if(oauthResponse)return oauthResponse;
  if(path==="/health"&&method==="GET"){
    try{await env.DB.prepare("SELECT 1").first();return json({success:true,service:"cenpaya-d1-worker",database:"connected"});}
    catch{return fail("D1 unavailable",503);}
  }
  const internalResponse=await handleInternalRoutes(request,env,url,path,method);
  if(internalResponse)return internalResponse;
  const authResponse=await handleAuthRoutes(request,env,url,path,method);
  if(authResponse)return authResponse;
  const user=await auth(request,env);
  const aiAssistantResponse=await handleAiAssistantRoutes(request,env,path,method,user);
  if(aiAssistantResponse)return aiAssistantResponse;
  const aiIndicatorResponse=await handleAiIndicatorRoutes(request,env,path,method,user);
  if(aiIndicatorResponse)return aiIndicatorResponse;
  const engineeringResponse=await handleEngineeringRoutes(request,env,{path,method,user});
  if(engineeringResponse)return engineeringResponse;
  const adminResponse=await handleAdminRoutes(request,env,{path,method,user});
  if(adminResponse)return adminResponse;
  const searchResponse=await handleSearchRoute(request,env,user?.id||null);
  if(searchResponse)return searchResponse;
  const videoResponse=await handleVideoRoutes(request,env,{url,path,method,user});
  if(videoResponse)return videoResponse;
  const lifecycleVideoResponse=await handleVideoLifecycleRoutes(request,env,{url,path,method,user});
  if(lifecycleVideoResponse)return lifecycleVideoResponse;
  const mediaResponse=await handleMediaRoutes(request,env,{url,path,method,user});
  if(mediaResponse)return mediaResponse;
  const profileResponse=await handleProfileRoutes(request,env,{url,path,method,user});
  if(profileResponse)return profileResponse;
  const socialResponse=await handleSocialRoutes(request,env,{url,path,method,user});
  if(socialResponse)return socialResponse;
  const communityResponse=await handleCommunityRoutes(request,env,{url,path,method,user});
  if(communityResponse)return communityResponse;
  const orderWorkflowResponse=await handleOrderWorkflowRoutes(request,env,{url,path,method,user});
  if(orderWorkflowResponse)return orderWorkflowResponse;
  const marketplaceResponse=await handleMarketplaceRoutes(request,env,{url,path,method,user});
  if(marketplaceResponse)return marketplaceResponse;
  return fail("Route not found",404);
}
export default { async scheduled(_event:ScheduledController,env:Env,ctx:ExecutionContext):Promise<void>{ ctx.waitUntil(Promise.all([processVideoQueue(env),processVideoLifecycleCleanupQueue(env),processListingRetentionQueue(env),runD1MaintenanceIfDue(env)]).then(()=>undefined)); }, async fetch(request:Request,env:Env):Promise<Response>{
  try{return withCors(await handle(request,env),request,env);}
  catch(error){console.error("D1 Worker request failed",error instanceof Error?error.message:"unknown");return withCors(fail("Internal server error",500),request,env);}
}};
