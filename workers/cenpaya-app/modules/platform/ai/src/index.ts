import type { Env } from "../../../../../shared/src/types.js";
import { auth } from "../../../../../shared/src/auth.js";
import { handleAiAssistantRoutes } from "./ai-assistant.js";
import { handleAiIndicatorRoutes } from "./ai-indicator.js";
import { handleSearchRoute } from "./search.js";
import { withDb } from "../../../../../shared/src/worker-context.js";
export default { async fetch(request:Request,raw:Env):Promise<Response>{const env=withDb(raw),url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/",method=request.method.toUpperCase(),user=await auth(request,env); return await handleAiAssistantRoutes(request,env,path,method,user) ?? await handleAiIndicatorRoutes(request,env,path,method,user) ?? await handleSearchRoute(request,env,user?.id||null) ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}}); } };
