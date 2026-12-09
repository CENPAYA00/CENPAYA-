import type { Env } from "../../shared/src/types.js";
import { handleSessionExchange } from "./supabase-auth.js";
import { withDb } from "../../shared/src/worker-context.js";
import { handleVerificationRoutes } from "./verification.js";
export default { async fetch(request: Request, raw: Env): Promise<Response> {
 const env=withDb(raw); const url=new URL(request.url); const path=url.pathname.replace(/\/$/,"")||"/"; const method=request.method.toUpperCase();
 const verification=await handleVerificationRoutes(request,env,path,method); if(verification)return verification;
 const response=await handleSessionExchange(request,env,path,method);
 return response ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}});
} };
