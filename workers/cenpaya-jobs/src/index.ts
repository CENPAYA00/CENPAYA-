import type { Env } from "../../shared/src/types.js";
import { createDb, type SupabaseDatabase } from "../../shared/src/supabase-db.js";
import { runSupabaseMaintenance } from "./supabase-maintenance.js";
import { processModerationQueue } from "../../cenpaya-admin/src/moderation.js";
import { processVideoQueue } from "../../cenpaya-storage/src/video.js";
import { processVideoLifecycleCleanupQueue, processListingRetentionQueue } from "../../cenpaya-storage/src/video-lifecycle.js";
interface JobsEnv extends Env {
  ESCROW?: Fetcher;
  ESCROW_INTERNAL_SECRET?: string;
  CHAT?: Fetcher;
  INTERNAL_CALL_SECRET?: string;
}
function withDb(raw: JobsEnv): JobsEnv { return { ...raw, DB: createDb(raw) as SupabaseDatabase }; }
async function runNotificationDelivery(env: JobsEnv): Promise<void> {
  if (!env.CHAT || !env.INTERNAL_CALL_SECRET) { console.error("notification_delivery_not_configured"); return; }
  const response = await env.CHAT.fetch(new Request("https://chat.internal/internal/notifications/deliver", {
    method: "POST", headers: { "X-CenPaya-Internal": env.INTERNAL_CALL_SECRET },
  }));
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("notification_delivery_failed:" + response.status + ":" + detail.slice(0, 240));
  }
  const result = await response.json().catch(() => null);
  console.info("notification_delivery_completed", JSON.stringify(result));
}
async function runEscrowReconciliation(env: JobsEnv): Promise<void> {
  if (!env.ESCROW || !env.ESCROW_INTERNAL_SECRET) { console.error("escrow_reconciliation_not_configured"); return; }
  const response = await env.ESCROW.fetch(new Request("https://escrow.internal/internal/reconcile", {
    method: "POST", headers: { "X-CenPaya-Escrow-Secret": env.ESCROW_INTERNAL_SECRET },
  }));
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("escrow_reconciliation_failed:" + response.status + ":" + detail.slice(0, 300));
  }
  const result = await response.json().catch(() => null);
  console.info("escrow_reconciliation_completed", JSON.stringify(result));
}
export default {
  async fetch(): Promise<Response> {
    return new Response(JSON.stringify({ success: false, error: "private_worker_only" }), {
      status: 404, headers: { "Content-Type": "application/json" },
    });
  },
  async scheduled(_event: ScheduledController, raw: JobsEnv, ctx: ExecutionContext): Promise<void> {
    const env = withDb(raw);
    const tasks: Array<[string, Promise<unknown>]> = [
      ["video_queue", processVideoQueue(env)],
      ["video_lifecycle_cleanup", processVideoLifecycleCleanupQueue(env)],
      ["listing_retention", processListingRetentionQueue(env)],
      ["supabase_maintenance", runSupabaseMaintenance(env)],
      ["moderation_queue", processModerationQueue(env)],
      ["escrow_reconciliation", runEscrowReconciliation(env)],
      ["notification_delivery", runNotificationDelivery(env)],
    ];
    ctx.waitUntil(Promise.allSettled(tasks.map(([, promise]) => promise)).then(results => {
      results.forEach((result, index) => {
        if (result.status === "rejected") console.error("jobs_task_failed", tasks[index][0],
          result.reason instanceof Error ? result.reason.message : String(result.reason));
      });
    }));
  },
};
