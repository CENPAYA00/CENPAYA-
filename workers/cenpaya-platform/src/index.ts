import type { Env } from "../../shared/src/types.js";
import { withDb } from "../../shared/src/worker-context.js";
import storage from "../modules/storage/src/index.js";
import ai from "../modules/ai/src/index.js";
import admin from "../modules/admin/src/index.js";
import control from "../modules/control/src/index.js";
import escrow from "../../cenpaya-commerce/modules/escrow/src/index.js";
import cache from "../modules/cache/src/index.js";
import {
  processVideoQueue,
} from "../modules/storage/src/video.js";
import {
  processVideoLifecycleCleanupQueue,
  processListingRetentionQueue,
} from "../modules/storage/src/video-lifecycle.js";
import { processModerationQueue } from "../modules/admin/src/moderation.js";
import {
  processNotificationEmailQueue,
  processNotificationPushQueue,
} from "../../cenpaya-social/modules/chat/src/notification-delivery.js";
import { runSupabaseMaintenance } from "../modules/jobs/src/supabase-maintenance.js";

interface PlatformEnv extends Env {
  FINANCIAL: Fetcher;
  CACHE?: KVNamespace;
  MEDIA_BUCKET?: R2Bucket;
  INTERNAL_CALL_SECRET?: string;
  ESCROW_INTERNAL_SECRET?: string;
  GEMINI_API_KEY?: string;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

function asFetcher(fetchHandler: (request: Request) => Promise<Response>): Fetcher {
  return { fetch: fetchHandler } as unknown as Fetcher;
}

function adminControlPath(path: string): boolean {
  return is(path, "/api/v1/admin") || is(path, "/api/control");
}
function adminPath(path: string): boolean {
  return is(path, "/api/admin") || is(path, "/api/team") ||
    is(path, "/api/moderation") || is(path, "/api/staff/tasks");
}
function storagePath(path: string): boolean {
  return is(path, "/api/media") || is(path, "/api/videos") ||
    is(path, "/api/video-assets") || path === "/api/reels" ||
    path === "/api/posts/media" || path === "/api/me/media" ||
    path === "/api/market/media" || path === "/api/chat/media" ||
    is(path, "/api/chat/videos");
}
function aiPath(path: string): boolean {
  return is(path, "/api/ai") || path === "/api/search" ||
    /^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path);
}

async function runEscrowReconciliation(env: PlatformEnv): Promise<void> {
  if (!env.ESCROW_INTERNAL_SECRET) {
    console.warn("escrow_reconciliation_skipped", "ESCROW_INTERNAL_SECRET is not configured");
    return;
  }
  const response = await escrow.fetch(new Request("https://escrow.internal/internal/reconcile", {
    method: "POST",
    headers: { "X-CenPaya-Escrow-Secret": env.ESCROW_INTERNAL_SECRET },
  }), env);
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("escrow_reconciliation_failed:" + response.status + ":" + detail.slice(0, 300));
  }
  console.info("escrow_reconciliation_completed", await response.text());
}

export default {
  async fetch(request: Request, raw: PlatformEnv): Promise<Response> {
    const env = { ...withDb(raw), ...raw } as PlatformEnv;
    const path = new URL(request.url).pathname.replace(/\/$/, "") || "/";
    const method = request.method.toUpperCase();

    if (path === "/health" || path === "/healthz") return json({ success: true, service: "cenpaya-platform" });

    if (adminControlPath(path)) {
      const adminBinding = asFetcher((innerRequest) => admin.fetch(innerRequest, env));
      const escrowBinding = asFetcher((innerRequest) => escrow.fetch(innerRequest, env));
      return control.fetch(request, {
        FINANCIAL: env.FINANCIAL,
        ADMIN: adminBinding,
        ESCROW: escrowBinding,
      });
    }
    if (adminPath(path) || (path === "/api/v1/admin/moderation/flags" ||
        path.startsWith("/api/v1/admin/moderation/flags/"))) return admin.fetch(request, env);
    if (storagePath(path)) return storage.fetch(request, env);
    if (aiPath(path)) return ai.fetch(request, env);

    if (path.startsWith("/internal/cache/")) {
      if (!env.CACHE || !env.INTERNAL_CALL_SECRET) return json({ success: false, error: "cache_not_configured" }, 503);
      return cache.fetch(request, { CACHE: env.CACHE, INTERNAL_CALL_SECRET: env.INTERNAL_CALL_SECRET });
    }
    return json({ success: false, error: "not_found" }, 404);
  },

  async scheduled(event: ScheduledController, raw: PlatformEnv, ctx: ExecutionContext): Promise<void> {
    const env = { ...withDb(raw), ...raw } as PlatformEnv;
    const tasks: Array<[string, Promise<unknown>]> = [
      ["video_queue", processVideoQueue(env)],
      ["video_lifecycle_cleanup", processVideoLifecycleCleanupQueue(env)],
      ["listing_retention", processListingRetentionQueue(env)],
      ["moderation_queue", processModerationQueue(env)],
      ["supabase_maintenance", runSupabaseMaintenance(env)],
      ["notification_email", processNotificationEmailQueue(env).then(result => { console.info("notification_email_delivery", JSON.stringify(result)); return result; })],
      ["notification_push", processNotificationPushQueue(env).then(result => { console.info("notification_push_delivery", JSON.stringify(result)); return result; })],
    ];
    tasks.push(["escrow_reconciliation", runEscrowReconciliation(env)]);
    ctx.waitUntil(Promise.allSettled(tasks.map(([, task]) => task)).then(results => {
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          console.error("platform_task_failed", tasks[index][0],
            result.reason instanceof Error ? result.reason.message : String(result.reason));
        }
      });
      console.info("platform_scheduled_tasks_finished", JSON.stringify({ cron: event.cron, tasks: tasks.length }));
    }));
  },
};
