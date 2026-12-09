import type { Env } from "../../shared/src/types.js";
import { auth } from "../../shared/src/auth.js";
import { handleProfileRoutes } from "./profiles.js";
import { handleSocialRoutes } from "./social.js";
import { handleCommunityRoutes } from "./community.js";
import { withDb } from "../../shared/src/worker-context.js";
export default { async fetch(request:Request,raw:Env):Promise<Response>{const env=withDb(raw),url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/",method=request.method.toUpperCase(),user=await auth(request,env); const ctx={url,path,method,user}; return await handleProfileRoutes(request,env,ctx) ?? await handleSocialRoutes(request,env,ctx) ?? await handleCommunityRoutes(request,env,ctx) ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}}); } };
