import type {Env,User} from "./types.js";
import {uuid} from "./security.js";
type C={url:URL;path:string;method:string;user:User|null};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const fail=(error:string,status=400)=>json({success:false,error},status);
const MAX_BYTES=500*1024*1024;
export function normalizeVideoRating(value:unknown):number|null{
 return typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=5?value:null;
}
async function processor(env:Env,path:string,data?:unknown,method="POST"){
 if(!env.VIDEO_PROCESSOR_TOKEN)return null;
 const headers={"Authorization":"Bearer "+env.VIDEO_PROCESSOR_TOKEN,...(data?{"Content-Type":"application/json"}:{})};
 const init:RequestInit={method,headers,body:data?JSON.stringify(data):undefined};
 if(env.VIDEO_PROCESSOR)return env.VIDEO_PROCESSOR.fetch("https://video-processor.internal"+path,init);
 const base=env.VIDEO_PROCESSOR_URL?.trim();
 if(!base)return null;
 let endpoint:URL;
 try{endpoint=new URL(path,base);}catch{return null;}
 if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password)return null;
 return fetch(endpoint,init);
}
export async function handleVideoRoutes(request:Request,env:Env,{url,path,method,user}:C):Promise<Response|null>{
 if(path==="/api/videos/upload-intent"||path==="/api/videos/publish"||path==="/api/reels"||path.startsWith("/api/videos/")){
  return fail("Standalone video posts and Reels are no longer supported. Videos are available in chat and marketplace/freelance listings.",410);
 }
 return null;
}
export async function processVideoQueue(env:Env):Promise<void>{
 const master=await env.DB.prepare("SELECT enabled FROM feature_flags WHERE key='video_global'").first<{enabled:number}>().catch(()=>null);
 if(Number(master?.enabled||0)!==1||(!env.VIDEO_PROCESSOR&&!env.VIDEO_PROCESSOR_URL)||!env.VIDEO_PROCESSOR_TOKEN)return;
 const jobs=await env.DB.prepare(`SELECT j.id AS job_id,v.id AS video_id,v.source_key,v.source_bytes,v.mime_type,v.purpose,v.max_duration_seconds
  FROM video_processing_jobs j JOIN video_assets v ON v.id=j.video_id
  WHERE (j.status='queued' OR (j.status='processing' AND j.updated_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-10 minutes')))
    AND v.status='processing' AND v.purpose IN ('listing','chat') ORDER BY j.created_at LIMIT 5`).all<Record<string,unknown>>();
 for(const job of jobs.results){
  const claimed=await env.DB.prepare("UPDATE video_processing_jobs SET status='processing',attempts=attempts+1 ,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND (status='queued' OR (status='processing' AND updated_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-10 minutes')))").bind(job.job_id).run();
  if(!claimed.meta.changes)continue;
  try{
   const response=await processor(env,"/v1/process",{video_id:job.video_id,source_key:job.source_key,source_bytes:job.source_bytes,mime_type:job.mime_type,max_duration_seconds:job.max_duration_seconds,gemini_api_key:env.GEMINI_API_KEY||""});
   if(!response||!response.ok)throw new Error("Processor unavailable");
   const result=await response.json() as {status?:string;hls_key?:string;thumbnail_key?:string;duration_seconds?:number;width?:number;height?:number;sha256?:string;backup?:string;video_ai_indicator?:{status?:"completed"|"unavailable";classification?:"possible_ai_generated"|"no_clear_signal"|"inconclusive";confidence?:number|null;reason?:string;model?:string|null;sampled_frames?:number}};
   if(result.status!=="ready"||!result.hls_key||result.backup!=="verified"||!Number.isFinite(Number(result.duration_seconds))||Number(result.duration_seconds)>Math.min(180,Number(job.max_duration_seconds||180)))throw new Error("HLS, duration or backup verification failed");
   await env.DB.batch([
    env.DB.prepare("UPDATE video_assets SET status='ready',hls_key=?,thumbnail_key=?,duration_seconds=?,width=?,height=?,failure_code=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='processing'").bind(result.hls_key,result.thumbnail_key||null,result.duration_seconds||null,result.width||null,result.height||null,job.video_id),
    env.DB.prepare("UPDATE video_processing_jobs SET status='completed',last_error=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(job.job_id),
    env.DB.prepare("INSERT OR REPLACE INTO video_backup_jobs(id,video_id,object_key,checksum_sha256,status,attempts) VALUES(?,?,?,?,'verified',1)").bind(uuid(),job.video_id,job.source_key,result.sha256||"")
   ]);
   try {
    await env.DB.prepare("INSERT INTO ai_video_indicator_results(video_id,status,classification,confidence,reason,model,sampled_frames,updated_at) VALUES(?,?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(video_id) DO UPDATE SET status=excluded.status,classification=excluded.classification,confidence=excluded.confidence,reason=excluded.reason,model=excluded.model,sampled_frames=excluded.sampled_frames,updated_at=excluded.updated_at").bind(job.video_id,result.video_ai_indicator?.status||"unavailable",result.video_ai_indicator?.classification||"inconclusive",result.video_ai_indicator?.confidence??null,result.video_ai_indicator?.reason||"Video AI analysis was not returned",result.video_ai_indicator?.model||null,Number(result.video_ai_indicator?.sampled_frames||0)).run();
   } catch(error) { console.warn("Video AI Indicator result storage unavailable; video remains ready", error instanceof Error ? error.message : "unknown"); }
  }catch(error){
   const current=await env.DB.prepare("SELECT attempts FROM video_processing_jobs WHERE id=?").bind(job.job_id).first<{attempts:number}>();
   const terminal=Number(current?.attempts||0)>=3;
   await env.DB.batch([
    env.DB.prepare("UPDATE video_processing_jobs SET status=?,last_error=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(terminal?"failed":"queued",String(error instanceof Error?error.message:"processing_failed").slice(0,500),job.job_id),
    ...(terminal?[env.DB.prepare("UPDATE video_assets SET status='failed',failure_code='processing_failed',retention_expires_at=CASE WHEN purpose IN ('delivery','listing','chat') THEN strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days') ELSE retention_expires_at END,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(job.video_id)]:[])
   ]);
  }
 }
}
