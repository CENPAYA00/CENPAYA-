interface Env {
 ALLOWED_ORIGINS?:string; RATE_LIMITER?:{limit(input:{key:string}):Promise<{success:boolean}>}; API_CORE:Fetcher; AUTH:Fetcher; SOCIAL:Fetcher; CHAT:Fetcher; MARKETPLACE:Fetcher; STORAGE:Fetcher; AI:Fetcher; ADMIN:Fetcher; CONTROL:Fetcher; FINANCIAL:Fetcher; GROWTH:Fetcher; ESCROW:Fetcher; JOBS:Fetcher; FEED:Fetcher; CACHE:Fetcher;
}
const json=(body:unknown,status:number)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function origins(env:Env){return (env.ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);}
function select(path:string,env:Env):Fetcher{
 if(path.startsWith("/api/auth/"))return env.AUTH;
 if(/^\/api\/(notifications|push)(\/|$)/.test(path)||path==="/internal/notifications/events")return env.API_CORE;
 if(path==="/api/feed"||path.startsWith("/api/feed/")||path==="/api/me/feed-interests")return env.FEED;
 if(/^\/api\/(profiles?|social|community|follows?)(\/|$)/.test(path))return env.SOCIAL;
 if(/^\/api\/(chat|messages)(\/|$)/.test(path))return env.CHAT;
 if(/^\/api\/(marketplace|listings?|products)(\/|$)/.test(path))return env.MARKETPLACE;
 if(/^\/api\/(media|video)(\/|$)/.test(path))return env.STORAGE;
 if(/^\/api\/(ai|search)(\/|$)/.test(path))return env.AI;
 if(/^\/api\/(admin|team|moderation)(\/|$)/.test(path))return env.ADMIN;
 if(/^\/api\/(referrals|boosts|subscriptions|ads)(\/|$)/.test(path)||/^\/api\/v1\/(referrals|boosts|subscriptions)(\/|$)/.test(path))return env.GROWTH;
 if(/^\/api\/v1\/(orders|escrow|service-orders)(\/|$)/.test(path)||path==="/api/v1/checkout/service-orders"||path==="/api/v1/me/disputes/active-count")return env.ESCROW;
 if(/^\/api\/v1\/admin(\/|$)/.test(path))return env.CONTROL;
 if(/^\/api\/v1\/(wallet|ledger|payments|checkout)(\/|$)/.test(path))return env.FINANCIAL;
 if(path.startsWith("/api/control/"))return env.CONTROL;
 return env.API_CORE;
}
export default {async fetch(request:Request,env:Env):Promise<Response>{const origin=request.headers.get("Origin"),allowed=origins(env);if(origin&&!allowed.includes(origin))return json({success:false,error:"origin_not_allowed"},403);if(request.method==="OPTIONS"){if(!origin||!allowed.includes(origin))return json({success:false,error:"origin_not_allowed"},403);return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST,PATCH,PUT,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization,X-Cenpaya-Internal","Access-Control-Allow-Credentials":"true","Access-Control-Max-Age":"86400","Vary":"Origin"}});}const url=new URL(request.url);const ip=request.headers.get("CF-Connecting-IP")||"unknown";if(env.RATE_LIMITER){try{const decision=await env.RATE_LIMITER.limit({key:ip+":"+url.pathname.split("/").slice(0,4).join("/")});if(!decision.success)return json({success:false,error:"rate_limited"},429);}catch(error){console.error("gateway_rate_limit_unavailable",String(error));return json({success:false,error:"temporarily_unavailable"},503);}}const target=select(url.pathname,env);try{const response=await target.fetch(request);if(!origin)return response;const h=new Headers(response.headers);h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Credentials","true");h.set("Vary","Origin");return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});}catch(error){console.error("gateway_upstream_failure",String(error));return json({success:false,error:"upstream_unavailable"},503);}}};
