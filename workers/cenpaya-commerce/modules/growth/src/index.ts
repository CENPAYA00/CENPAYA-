import type { Env } from "../../../../shared/src/types.js";
import { auth } from "../../../../shared/src/auth.js";
import { handleReferralRoutes } from "./referrals.js";
import { handleBoostCampaignRoutes } from "./campaigns.js";
import { withDb } from "../../../../shared/src/worker-context.js";
interface GrowthEnv extends Env { FINANCIAL?: Fetcher; }
export default { async fetch(request:Request,raw:GrowthEnv):Promise<Response>{const env:GrowthEnv={...withDb(raw),FINANCIAL:raw.FINANCIAL},url=new URL(request.url),path=url.pathname.replace(/\/$/,"")||"/",method=request.method.toUpperCase(),user=await auth(request,env); const response=await handleReferralRoutes(env,{path,method,user}); if(response)return response; const campaignResponse=await handleBoostCampaignRoutes(request,env,{path,method,user}); if(campaignResponse)return campaignResponse; if(env.FINANCIAL)return env.FINANCIAL.fetch(request); return new Response(JSON.stringify({success:false,error:"not_found"}),{status:404,headers:{"Content-Type":"application/json"}}); } };
