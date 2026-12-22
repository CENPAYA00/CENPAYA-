import type { Env } from "../../../../shared/src/types.js";
import { auth } from "../../../../shared/src/auth.js";
import { handleAiAssistantRoutes } from "./ai-assistant.js";
import { handleAiIndicatorRoutes } from "./ai-indicator.js";
import { handleSearchRoute } from "./search.js";
import { generateGeminiReply } from "./gemini-provider.js";
import { withDb } from "../../../../shared/src/worker-context.js";
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
export default {
  async fetch(request: Request, raw: Env): Promise<Response> {
    const env = withDb(raw);
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const method = request.method.toUpperCase();
    const user = await auth(request, env);
    const key = (env as any).GEMINI_API_KEY as string | undefined;
    if (key && (path === "/api/ai/assistant/status" || path === "/api/ai/assistant/chat")) {
      // Keep existing account authorization and feature flag checks.
      const status = await handleAiAssistantRoutes(request, env, "/api/ai/assistant/status", "GET", user);
      if (!status?.ok) return status || json({ success: false, error: "assistant_status_unavailable" }, 503);
      const state = await status.json() as { data?: { enabled?: boolean } };
      const enabled = state.data?.enabled === true;
      if (path === "/api/ai/assistant/status") return method === "GET" ? json({ success: true, data: { ...state.data, available: enabled, provider: "gemini" } }) : json({ success: false, error: "method_not_allowed" }, 405);
      if (method !== "POST") return json({ success: false, error: "method_not_allowed" }, 405);
      if (!enabled) return json({ success: false, error: "CenPaya Assistant is currently disabled" }, 403);
      if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json({ success: false, error: "JSON body required" }, 415);
      const body = await request.json().catch(() => null) as any;
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(k => k !== "messages") || !Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) return json({ success: false, error: "Invalid assistant request" }, 400);
      let total = 0;
      for (const m of body.messages) {
        if (!m || typeof m !== "object" || Array.isArray(m) || Object.keys(m).some(k => k !== "role" && k !== "content") || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || !m.content.trim() || m.content.length > 4000) return json({ success: false, error: "Invalid assistant messages" }, 400);
        total += m.content.length;
      }
      if (total > 12000 || body.messages[body.messages.length - 1].role !== "user") return json({ success: false, error: "Invalid assistant messages" }, 400);
      try {
        const model = String((env as any).GEMINI_ASSISTANT_MODEL || "gemini-2.5-flash");
        const answer = await generateGeminiReply(key, body.messages, model);
        if (!answer) return json({ success: false, error: "AI returned an empty response" }, 502);
        return json({ success: true, data: { message: answer.slice(0, 8000), related_results: [], model } });
      } catch (error) {
        console.error("gemini_assistant_failed", error instanceof Error ? error.message : "unknown");
        return json({ success: false, error: "AI provider unavailable" }, 503);
      }
    }
    return await handleAiAssistantRoutes(request, env, path, method, user)
      ?? await handleAiIndicatorRoutes(request, env, path, method, user)
      ?? await handleSearchRoute(request, env, user?.id || null)
      ?? json({ success: false, error: "not_found" }, 404);
  },
};
