import type { Env } from "../../shared/src/types.js";
import { auth } from "../../shared/src/auth.js";
import { handleProfileRoutes } from "./profiles.js";
import { handleSocialRoutes } from "./social.js";
import { handleCommunityRoutes } from "./community.js";
import { withDb } from "../../shared/src/worker-context.js";
import chat from "../../cenpaya-chat/src/index.js";
import feed from "../../cenpaya-feed/src/index.js";
export default {
 async fetch(request:Request,raw:Env):Promise<Response>{
  const url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/";
  if (path === "/api/chat" || path.startsWith("/api/chat/") || path.startsWith("/api/notifications") || path.startsWith("/api/push") || path.startsWith("/internal/notifications")) return chat.fetch(request,raw);
  if (path === "/api/feed" || path.startsWith("/api/feed/") || path === "/api/me/feed-interests") return feed.fetch(request,raw);
  const env=withDb(raw),method=request.method.toUpperCase(),user=await auth(request,env);
  const ctx={url,path,method,user};
  return await handleProfileRoutes(request,env,ctx) ?? await handleSocialRoutes(request,env,ctx) ?? await handleCommunityRoutes(request,env,ctx) ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}});
 },
 async scheduled(_event:ScheduledController,raw:Env,ctx:ExecutionContext):Promise<void>{
  const env=withDb(raw);
  ctx.waitUntil((async()=>{
   // Four-hour integrity pass: repair follower counters if a prior write/transaction was interrupted.
   const result=await env.DB.prepare(`WITH actual AS (
    SELECT u.id,COUNT(f.follower_id)::integer AS total
    FROM users u LEFT JOIN user_follows f ON f.following_id=u.id
    GROUP BY u.id
   )
   UPDATE users u SET followers_count=actual.total,updated_at=now()
   FROM actual WHERE u.id=actual.id AND u.followers_count IS DISTINCT FROM actual.total`).run();
   console.info("social_follower_counter_reconciliation",result.meta.changes);
  })().catch(error=>{console.error("social_scheduled_maintenance_failed",error instanceof Error?error.message:"unknown");}));
 }
};
