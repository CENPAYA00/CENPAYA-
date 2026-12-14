import type { Env } from "../../../../../shared/src/types.js";
import { auth } from "../../../../../shared/src/auth.js";
import { handleAdminRoutes } from "./admin.js";
import { handleModerationAdminRoutes, processModerationQueue } from "./moderation.js";
import { handleTeamWorkspaceRoutes } from "./team-workspace.js";
import { withDb } from "../../../../../shared/src/worker-context.js";
export default { async fetch(request:Request,raw:Env):Promise<Response>{const env=withDb(raw),url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/",method=request.method.toUpperCase(),user=await auth(request,env); const ctx={path,method,user}; return await handleTeamWorkspaceRoutes(request,env,ctx) ?? await handleAdminRoutes(request,env,ctx) ?? await handleModerationAdminRoutes(request,env,ctx) ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}}); } };
