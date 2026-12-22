import type { Env } from "../../../../shared/src/types.js";
import { auth } from "../../../../shared/src/auth.js";
import { withDb } from "../../../../shared/src/worker-context.js";
import { handleChatRoutes } from "./routes.js";
import { handleNotificationRoutes } from "./notifications.js";
import { processNotificationEmailQueue, processNotificationPushQueue } from "./notification-delivery.js";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
export default {
  async fetch(request: Request, raw: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const method = request.method.toUpperCase();
    if (path === "/health" && method === "GET") return json({ success: true, service: "cenpaya-chat" });
    const env = withDb(raw);
    if (path === "/internal/notifications/deliver" && method === "POST") {
      const secret = request.headers.get("X-CenPaya-Internal") || "";
      if (!env.INTERNAL_CALL_SECRET || secret !== env.INTERNAL_CALL_SECRET) return json({ success: false, error: "Forbidden" }, 403);
      const [email, push] = await Promise.all([
        processNotificationEmailQueue(env),
        processNotificationPushQueue(env),
      ]);
      return json({ success: true, delivery: { email, push } });
    }
    const user = await auth(request, env);
    const notification = await handleNotificationRoutes(request, env, path, method, user);
    if (notification) return notification;
    if (path === "/api/chat" || path.startsWith("/api/chat/") ||
        path === "/api/reports" || path === "/api/report-reasons" ||
        path === "/api/support" || path.startsWith("/api/support/") ||
        path === "/api/staff/profile" || path.startsWith("/api/staff/tickets/") || path === "/api/staff/tickets") {
      const response = await handleChatRoutes(request, env, { url, path, method, user });
      if (response) return response;
    }
    return json({ success: false, error: "not_found" }, 404);
  },
};
