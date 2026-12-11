import type { Env } from "../../shared/src/types.js";
import { withDb } from "../../shared/src/worker-context.js";
import storage from "../../cenpaya-storage/src/index.js";
import ai from "../../cenpaya-ai/src/index.js";
import admin from "../../cenpaya-admin/src/index.js";
import control from "../../cenpaya-control/src/index.js";
import escrow from "../../cenpaya-escrow/src/index.js";
import cache from "../../cenpaya-cache/src/index.js";
import {
  processVideoQueue,
} from "../../cenpaya-storage/src/video.js";
import {
  processVideoLifecycleCleanupQueue,
  processListingRetentionQueue,
} from "../../cenpaya-storage/src/video-lifecycle.js";
import { processModerationQueue } from "../../cenpaya-admin/src/moderation.js";
import {
  processNotificationEmailQueue,
  processNotificationPushQueue,
} from "../../cenpaya-chat/src/notification-delivery.js";
import { runSupabaseMaintenance } from "../../cenpaya-jobs/src/supabase-maintenance.js";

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

function asFetcher(handler: { fetch(request: Request, env: never): Promise<Response> }, env: PlatformEnv): Fetcher {
  return {
    fetch(input: RequestInfo | URL, init?: RequestInit) {
      const request = input instanceof Request ? input : new Request(input, init);
      return handler.fetch(request, env as never);
    },
  } as Fetcher;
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
    path === "/api/market/media" || path === "/api/chat/media") ||
    is(path, "/api/chat/videos");
}
function aiPath(path: string): boolean {
  return is(path, "/api/ai") || path === "/api/search" ||
    /^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path);
}

export default {
  async fetch(request: Request, raw: PlatformEnv): Promise<Response> {
    const env = { ...withDb(raw), ...raw } as PlatformEnv;
    const path = new URL(request.url).pathname.replace(/\/$/, "") || "/";
    const method = request.method.toUpperCase();

    if (path === "/health" || path === "/healthz") return json({ success: true, service: "cenpaya-platform" });

    if (adminControlPath(path)) {
      const adminBinding = asFetcher(admin, env);
      const escrowBinding = asFetcher(escrow, env);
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
      ["notification_email", processNotificationEmailQueue(env)],
      ["notification_push", processNotificationPushQueue(env)],
    ];
    if (env.ESCROW_INTERNAL_SECRET) {
      tasks.push(["escrow_reconciliation", escrow.fetch(new Request("https://escrow.internal/internal/reconcile", {
        method: "POST", headers: { "X-CenPaya-Escrow-Secret": env.ESCROW_INTERNAL_SECRET },
      }), env)]);
    }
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
