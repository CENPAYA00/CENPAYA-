import type { Env } from "../../shared/src/types.js";
import { auth } from "../../shared/src/auth.js";
import { withDb } from "../../shared/src/worker-context.js";
import { handleSocialRoutes } from "../../cenpaya-social/src/social.js";

/**
 * Dedicated Feed Engine entry point. Feed ranking, visibility checks,
 * engagement events and interest signals remain in the established handler
 * so the extracted service keeps the existing database semantics.
 */
export default {
  async fetch(request: Request, raw: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const isFeedRoute = path === "/api/feed" || path === "/api/feed/events" ||
      path === "/api/me/feed-interests";
    if (!isFeedRoute) {
      return new Response(JSON.stringify({ success: false, error: "not_found" }), {
        status: 404, headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const env = withDb(raw);
    const method = request.method.toUpperCase();
    const user = await auth(request, env);
    const response = await handleSocialRoutes(request, env, { url, path, method, user });
    return response ?? new Response(JSON.stringify({ success: false, error: "not_found" }), {
      status: 404, headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  },
};
