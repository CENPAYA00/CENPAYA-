import type { Env } from "../../shared/src/types.js";
import { handleSessionExchange } from "./supabase-auth.js";
import { withDb } from "../../shared/src/worker-context.js";
export default { async fetch(request: Request, raw: Env): Promise<Response> {
 const env=withDb(raw); const url=new URL(request.url); const response=await handleSessionExchange(request,env,url.pathname.replace(/\/$/,"")||"/",request.method.toUpperCase());
 return response ?? new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}});
} };
