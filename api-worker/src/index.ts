import type { Env } from "./types.js";
import { createDb } from "./supabase-db.js";
import type { SupabaseDatabase } from "./supabase-db.js";
import { handleModerationAdminRoutes } from "./moderation.js";
import { handleSessionExchange } from "./supabase-auth.js";
import { auth } from "./auth.js";
import { handleProfileRoutes } from "./profiles.js";
import { handleMarketplaceRoutes } from "./marketplace.js";
import { handleOrderWorkflowRoutes } from "./order-workflows.js";
import { handleCommunityRoutes } from "./community.js";
import { handleSocialRoutes } from "./social.js";
import { handleMediaRoutes } from "./media.js";
import { handleSearchRoute } from "./search.js";
import { handleVideoRoutes } from "./video.js";
import { handleVideoLifecycleRoutes } from "./video-lifecycle.js";
import { handleAdminRoutes } from "./admin.js";
import { handleTeamWorkspaceRoutes } from "./team-workspace.js";
import { handleAiAssistantRoutes } from "./ai-assistant.js";
import { handleAiIndicatorRoutes } from "./ai-indicator.js";
import { handleReferralRoutes } from "./referrals.js";
import { handleNotificationRoutes } from "./notifications.js";
import { processNotificationEmailQueue } from "./notification-delivery.js";
/** Bind the Supabase-backed database for this invocation (service-role key stays server-side). */
function withDb(env: Env): Env {
  return { ...env, DB: createDb(env) as SupabaseDatabase };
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
  // SMS eligibility and Owner/Super Admin SMS controls are owned by cenpaya-auth.
  if(path.startsWith("/api/auth/sms-admin/")){
    if(!env.AUTH)return fail("Auth administration service is unavailable",503);
    return env.AUTH.fetch(request);
  }
  // Email and phone verification are owned by the same dedicated Auth Worker.
  if(path.startsWith("/api/auth/verification/")){
    if(!env.AUTH)return fail("Auth verification service is unavailable",503);
    return env.AUTH.fetch(request);
  }
  // Password, OAuth and login are still handled by Supabase Auth directly.
  if(path.startsWith("/api/auth/"))return fail("Sign-in moved to Supabase.",410);
  if(path==="/health"&&method==="GET"){
    try{await env.DB.prepare("SELECT 1").first();return json({success:true,service:"cenpaya-api",database:"supabase"});}
    catch{return fail("Database unavailable",503);}
  }
  if(path==="/internal/notifications/deliver"&&method==="POST"){
    const secret=request.headers.get("X-CenPaya-Internal")||"";
    if(!env.INTERNAL_CALL_SECRET||secret!==env.INTERNAL_CALL_SECRET)return fail("Forbidden",403);
    const delivery=await processNotificationEmailQueue(env);
    return json({success:true,delivery});
  }
  const user=await auth(request,env);
  const notificationResponse=await handleNotificationRoutes(request,env,path,method,user);
  if(notificationResponse)return notificationResponse;
  if (path === "/api/feed/sponsored" && method === "GET") {
    if (!env.FEED) return fail("Feed service is unavailable",503);
    return env.FEED.fetch(request);
  }
  if (path.startsWith("/api/v1/boosts/campaigns") || path === "/api/v1/boosts/events") {
    if (!env.GROWTH) return fail("Growth service is unavailable",503);
    return env.GROWTH.fetch(request);
  }
  const referralResponse=await handleReferralRoutes(env,{path,method,user});
  if(referralResponse)return referralResponse;
  const aiAssistantResponse=await handleAiAssistantRoutes(request,env,path,method,user);
  if(aiAssistantResponse)return aiAssistantResponse;
  const aiIndicatorResponse=await handleAiIndicatorRoutes(request,env,path,method,user);
  if(aiIndicatorResponse)return aiIndicatorResponse;
  const teamResponse=await handleTeamWorkspaceRoutes(request,env,{path,method,user});
  if(teamResponse)return teamResponse;
  const adminResponse=await handleAdminRoutes(request,env,{path,method,user});
  if(adminResponse)return adminResponse;
  const moderationAdminResponse=await handleModerationAdminRoutes(request,env,{path,method,user});
  if(moderationAdminResponse)return moderationAdminResponse;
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
export default { async fetch(request:Request,rawEnv:Env):Promise<Response>{
  const env=withDb(rawEnv);
  try{return withCors(await handle(request,env),request,env);}
  catch(error){console.error("API Worker request failed",error instanceof Error?error.message:"unknown");return withCors(fail("Internal server error",500),request,env);}
}, async scheduled(_event:ScheduledController,rawEnv:Env,ctx:ExecutionContext):Promise<void>{
  const env=withDb(rawEnv);
  ctx.waitUntil((async()=>{
    const delivery=await processNotificationEmailQueue(env);
    console.info("api_notification_fallback_delivery",JSON.stringify(delivery));
  })().catch(error=>{console.error("api_scheduled_maintenance_failed",error instanceof Error?error.message:"unknown");}));
}};
