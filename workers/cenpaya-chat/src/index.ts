import type { Env } from "../../shared/src/types.js";
import { auth } from "../../shared/src/auth.js";
import { withDb } from "../../shared/src/worker-context.js";
import { handleCommunityRoutes } from "../../cenpaya-social/src/community.js";

/**
 * Dedicated chat service. Reuses the existing, authorization-checked chat
 * handlers and their established Supabase schema; it does not duplicate data
 * models or move message delivery away from the existing Realtime transport.
 */
export default {
  async fetch(request: Request, raw: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    if (path !== "/api/chat" && !path.startsWith("/api/chat/")) {
      return new Response(JSON.stringify({ success: false, error: "not_found" }), {
        status: 404, headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const env = withDb(raw);
    const method = request.method.toUpperCase();
    const user = await auth(request, env);
    const response = await handleCommunityRoutes(request, env, { url, path, method, user });
    return response ?? new Response(JSON.stringify({ success: false, error: "not_found" }), {
      status: 404, headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  },
};
