import type { Env } from "../../shared/src/types.js";
import { auth } from "../../shared/src/auth.js";
import { withDb } from "../../shared/src/worker-context.js";
import { selectAppTarget, type AppTarget } from "./routes.js";
import { handleProfileRoutes } from "../../cenpaya-social/src/profiles.js";
import { handleSocialRoutes } from "../../cenpaya-social/src/social.js";
import { handleCommunityRoutes } from "../../cenpaya-social/src/community.js";
import chat from "../../cenpaya-social/modules/chat/src/index.js";
import feed from "../../cenpaya-social/modules/feed/src/index.js";
import marketplace from "../../cenpaya-commerce/modules/marketplace/src/index.js";
import escrow from "../../cenpaya-commerce/modules/escrow/src/index.js";
import storage from "../../cenpaya-platform/modules/storage/src/index.js";
import ai from "../../cenpaya-platform/modules/ai/src/index.js";
import admin from "../../cenpaya-platform/modules/admin/src/index.js";
import control from "../../cenpaya-platform/modules/control/src/index.js";
import cache from "../../cenpaya-platform/modules/cache/src/index.js";
import { processVideoQueue } from "../../cenpaya-platform/modules/storage/src/video.js";
import { processVideoLifecycleCleanupQueue, processListingRetentionQueue } from "../../cenpaya-platform/modules/storage/src/video-lifecycle.js";
import { processModerationQueue } from "../../cenpaya-platform/modules/admin/src/moderation.js";
import { processNotificationEmailQueue, processNotificationPushQueue } from "../../cenpaya-social/modules/chat/src/notification-delivery.js";
import { runSupabaseMaintenance } from "../../cenpaya-platform/modules/jobs/src/supabase-maintenance.js";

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
const json = (body: unknown, status = 200, headers?: HeadersInit) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...Object.fromEntries(new Headers(headers).entries()) },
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
    path === "/api/reels" || path === "/api/posts/media" || path === "/api/me/media" ||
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

  const target = selectAppTarget(path, method) as AppTarget | null;
  if (!target) return json({ success: false, error: "not_found" }, 404);

  if (target === "AUTH") return raw.AUTH.fetch(request);
  if (target === "FINANCIAL") return raw.FINANCIAL.fetch(request);

  const env = { ...withDb(raw), ...raw } as AppEnv;
  if (target === "CHAT") return chat.fetch(request, env);
  if (target === "FEED") return feed.fetch(request, env);
  if (target === "MARKETPLACE") return marketplace.fetch(request, env);
  if (target === "ESCROW") return escrow.fetch(request, env);

  if (target === "PLATFORM") {
    if (is(path, "/api/v1/admin") || is(path, "/api/control")) {
      return control.fetch(request, {
        FINANCIAL: env.FINANCIAL,
        ADMIN: asFetcher(inner => admin.fetch(inner, env)),
        ESCROW: asFetcher(inner => escrow.fetch(inner, env)),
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

  const user = await auth(request, env);
  const ctx = { url, path, method, user };
  return await handleProfileRoutes(request, env, ctx) ??
    await handleSocialRoutes(request, env, ctx) ??
    await handleCommunityRoutes(request, env, ctx) ??
    json({ success: false, error: "not_found" }, 404);
}
async function runScheduled(env: AppEnv): Promise<void> {
  const db = withDb(env).DB;
  const followerRepair = db.prepare(`WITH actual AS (
    SELECT u.id,COUNT(f.follower_id)::integer AS total
    FROM users u LEFT JOIN user_follows f ON f.following_id=u.id
    GROUP BY u.id
  )
  UPDATE users u SET followers_count=actual.total,updated_at=now()
  FROM actual WHERE u.id=actual.id AND u.followers_count IS DISTINCT FROM actual.total`).run();
  const tasks: Array<[string, Promise<unknown>]> = [
    ["follower_counter_reconciliation", followerRepair],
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
