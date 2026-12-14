import type { Env } from "../../../../../shared/src/types.js";
import { auth } from "../../../../../shared/src/auth.js";
import { handleMediaRoutes } from "./media.js";
import { handleVideoRoutes, processVideoQueue } from "./video.js";
import { handleVideoLifecycleRoutes, processVideoLifecycleCleanupQueue, processListingRetentionQueue } from "./video-lifecycle.js";
import { withDb } from "../../../../../shared/src/worker-context.js";
export default { async fetch(request:Request,raw:Env):Promise<Response>{const env=withDb(raw),url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/",method=request.method.toUpperCase(),user=await auth(request,env); const ctx={url,path,method,user}; return await handleVideoRoutes(request,env,ctx) ?? await handleVideoLifecycleRoutes(request,env,ctx) ?? await handleMediaRoutes(request,env,ctx) ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}}); } };
