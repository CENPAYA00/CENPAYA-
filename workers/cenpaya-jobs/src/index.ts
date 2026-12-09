import type { Env } from "../../shared/src/types.js";
import { createDb, type SupabaseDatabase } from "../../shared/src/supabase-db.js";
import { runSupabaseMaintenance } from "./supabase-maintenance.js";
import { processModerationQueue } from "../../cenpaya-admin/src/moderation.js";
import { processVideoQueue } from "../../cenpaya-storage/src/video.js";
import { processVideoLifecycleCleanupQueue, processListingRetentionQueue } from "../../cenpaya-storage/src/video-lifecycle.js";
function withDb(raw:Env):Env{return {...raw,DB:createDb(raw) as SupabaseDatabase};}
export default { async fetch():Promise<Response>{return new Response(JSON.stringify({success:false,error:"private_worker_only"}),{status:404,headers:{"Content-Type":"application/json"}});}, async scheduled(_event:ScheduledController,raw:Env,ctx:ExecutionContext):Promise<void>{const env=withDb(raw);ctx.waitUntil(Promise.all([processVideoQueue(env),processVideoLifecycleCleanupQueue(env),processListingRetentionQueue(env),runSupabaseMaintenance(env),processModerationQueue(env)]).then(()=>undefined));} };
