import type { Env } from "../../shared/src/types.js";
import { withDb } from "../../shared/src/worker-context.js";
import { selectAppTarget, type AppTarget } from "./routes.js";
import chat from "../modules/chat/src/index.js";
import storage from "../modules/storage/src/index.js";
import ai from "../modules/ai/src/index.js";
import admin from "../modules/admin/src/index.js";
import control from "../modules/control/src/index.js";
import cache from "../modules/cache/src/index.js";
import { processVideoQueue } from "../modules/storage/src/video.js";
import { processVideoLifecycleCleanupQueue, processListingRetentionQueue } from "../modules/storage/src/video-lifecycle.js";
import { processModerationQueue } from "../modules/admin/src/moderation.js";
import { processNotificationEmailQueue, processNotificationPushQueue } from "../modules/chat/src/notification-delivery.js";
import { runSupabaseMaintenance } from "../modules/jobs/src/supabase-maintenance.js";
import { auth as authenticateApiUser } from "../../shared/src/auth.js";
import { handleProfileRoutes } from "./profile.js";
import { handleAccountRoutes } from "./account.js";

interface AppEnv extends Env {
  AUTH: Fetcher;
  FINANCIAL: Fetcher;
  ESCROW_INTERNAL_SECRET?: string;
  INTERNAL_CALL_SECRET?: string;
  CACHE?: KVNamespace;
  MEDIA_BUCKET?: R2Bucket;
  GEMINI_API_KEY?: string;
  SUPABASE_AI_HMAC_SECRET?: string;
  MEDIA_URL_SIGNING_SECRET?: string;
  AI?: Env["AI"];
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const allowedOrigins = (env: AppEnv) => {
  const values = (env.ALLOWED_ORIGINS || "").split(",").map(v => v.trim()).filter(Boolean);
  for (const origin of ["https://cenpaya.pages.dev", "http://localhost:5173"]) if (!values.includes(origin)) values.push(origin);
  return values;
};
function cors(response: Response, origin: string | null, env: AppEnv): Response {
  if (!origin || !allowedOrigins(env).includes(origin)) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Requested-With");
  headers.append("Vary", "Origin");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");
function asFetcher(fetchHandler: (request: Request) => Promise<Response>): Fetcher {
  return { fetch: fetchHandler } as unknown as Fetcher;
}
function storagePath(path: string): boolean {
  return is(path, "/api/media") || is(path, "/api/videos") || is(path, "/api/video-assets") ||
    path === "/api/me/media" ||
    path === "/api/market/media" || path === "/api/chat/media" || is(path, "/api/chat/videos");
}
function aiPath(path: string): boolean {
  return is(path, "/api/ai") || path === "/api/search" ||
    /^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path);
}
async function dispatch(request: Request, raw: AppEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const method = request.method.toUpperCase();
  if (path === "/health" || path === "/healthz") return json({ success: true, service: "cenpaya-app", workers: 3 });

  // Retired social features are blocked at the Worker boundary, not merely hidden in the UI.
  const retiredSocialPath =
    path === "/api/feed" || is(path, "/api/posts") || path === "/api/reels" ||
    is(path, "/api/follow") || is(path, "/api/follows") || is(path, "/api/social") ||
    is(path, "/api/saved") || path === "/api/me/social-summary" ||
    path === "/api/me/feed-interests" ||
    /^\/api\/profiles\/[^/]+\/(?:posts|follow|follow-status)$/.test(path);
  if (retiredSocialPath) return json({ success: false, error: "feature_unavailable" }, 404);


  const target = selectAppTarget(path, method) as AppTarget | null;
  if (!target) return json({ success: false, error: "not_found" }, 404);

  if (target === "AUTH") return raw.AUTH.fetch(request);
  if (target === "FINANCIAL") return raw.FINANCIAL.fetch(request);

  const env = { ...withDb(raw), ...raw } as AppEnv;
  if (target === "PROFILE") {
    const user = await authenticateApiUser(request, env);
    const context = { url, path, method, user };
    const profileResponse = await handleProfileRoutes(request, env, context);
    if (profileResponse) return profileResponse;

    // Preserve privacy, account and notification-preference settings without restoring social features.
    const retainedSettingsPath =
      path === "/api/me/privacy" || path === "/api/me/tagging-settings" ||
      path === "/api/me/notification-preferences" || path === "/api/me/profile-details-visibility" ||
      path === "/api/me/personal-details" || is(path, "/api/legal") || is(path, "/api/me/blocked-users") ||
      path === "/api/me/deactivate" || (path === "/api/me" && method === "DELETE");
    if (retainedSettingsPath) {
      const settingsResponse = await handleAccountRoutes(request, env, context);
      if (settingsResponse) return settingsResponse;
    }
    return json({ success: false, error: "not_found" }, 404);
  }
  if (target === "CHAT") return chat.fetch(request, env);

  if (target === "PLATFORM") {
    if (is(path, "/api/v1/admin") || is(path, "/api/control")) {
      return control.fetch(request, {
        FINANCIAL: env.FINANCIAL,
        ADMIN: asFetcher(inner => admin.fetch(inner, env)),
        ESCROW: env.FINANCIAL,
      });
    }
    if (is(path, "/api/admin") || is(path, "/api/team") || is(path, "/api/moderation") ||
        is(path, "/api/staff/tasks") || path === "/api/v1/admin/moderation/flags" ||
        path.startsWith("/api/v1/admin/moderation/flags/")) return admin.fetch(request, env);
    if (storagePath(path)) return storage.fetch(request, env);
    if (aiPath(path)) return ai.fetch(request, env);
    if (path.startsWith("/internal/cache/")) {
      if (!env.CACHE || !env.INTERNAL_CALL_SECRET) return json({ success: false, error: "cache_not_configured" }, 503);
      return cache.fetch(request, { CACHE: env.CACHE, INTERNAL_CALL_SECRET: env.INTERNAL_CALL_SECRET });
    }
    return json({ success: false, error: "not_found" }, 404);
  }

  return json({ success: false, error: "not_found" }, 404);
}
async function runScheduled(env: AppEnv): Promise<void> {
  const tasks: Array<[string, Promise<unknown>]> = [
    ["video_queue", processVideoQueue(env)],
    ["video_lifecycle_cleanup", processVideoLifecycleCleanupQueue(env)],
    ["listing_retention", processListingRetentionQueue(env)],
    ["moderation_queue", processModerationQueue(env)],
    ["supabase_maintenance", runSupabaseMaintenance(env)],
    ["notification_email", processNotificationEmailQueue(env)],
    ["notification_push", processNotificationPushQueue(env)],
  ];
  if (env.ESCROW_INTERNAL_SECRET) tasks.push(["escrow_reconciliation", env.FINANCIAL.fetch(new Request("https://financial.internal/internal/escrow/reconcile", {
    method: "POST", headers: { "X-CenPaya-Escrow-Secret": env.ESCROW_INTERNAL_SECRET },
  }))]);
  const results = await Promise.allSettled(tasks.map(([, task]) => task));
  results.forEach((result, index) => {
    if (result.status === "rejected") console.error("app_scheduled_task_failed", tasks[index][0],
      result.reason instanceof Error ? result.reason.message : String(result.reason));
  });
  console.info("app_scheduled_tasks_finished", JSON.stringify({ tasks: tasks.length }));
}
export default {
  async fetch(request: Request, raw: AppEnv): Promise<Response> {
    const origin = request.headers.get("Origin");
    if (origin && !allowedOrigins(raw).includes(origin)) return json({ success: false, error: "origin_not_allowed" }, 403);
    if (request.method === "OPTIONS") {
      if (!origin) return json({ success: false, error: "origin_not_allowed" }, 403);
      return cors(new Response(null, { status: 204 }), origin, raw);
    }
    try { return cors(await dispatch(request, raw), origin, raw); }
    catch (error) {
      console.error("cenpaya_app_request_failed", error instanceof Error ? error.message : "unknown");
      return cors(json({ success: false, error: "upstream_unavailable" }, 503), origin, raw);
    }
  },
  async scheduled(_event: ScheduledController, env: AppEnv, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduled(env));
  },
};
