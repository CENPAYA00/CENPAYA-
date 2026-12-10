import { isInternalPath, selectTarget, type Target } from "./routes.js";
interface Env {
  ALLOWED_ORIGINS?: string;
  LEGACY_FALLBACK?: string;
  RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  API_CORE?: Fetcher;
  AUTH: Fetcher; SOCIAL: Fetcher; CHAT: Fetcher; MARKETPLACE: Fetcher; STORAGE: Fetcher; AI: Fetcher;
  ADMIN: Fetcher; CONTROL: Fetcher; FINANCIAL: Fetcher; GROWTH: Fetcher; ESCROW: Fetcher; FEED: Fetcher;
}
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const origins = (env: Env) => (env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
const INTERNAL_HEADERS = ["x-cenpaya-internal", "x-cenpaya-escrow-secret"];
function cleanRequest(request: Request, path: string): Request {
  if (isInternalPath(path)) return request;
  const headers = new Headers(request.headers);
  for (const name of INTERNAL_HEADERS) headers.delete(name);
  return new Request(request, { headers });
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const allowed = origins(env);
    if (origin && !allowed.includes(origin)) return json({ success: false, error: "origin_not_allowed" }, 403);
    if (request.method === "OPTIONS") {
      if (!origin || !allowed.includes(origin)) return json({ success: false, error: "origin_not_allowed" }, 403);
      return new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
        "Access-Control-Allow-Credentials": "true", "Access-Control-Max-Age": "86400", "Vary": "Origin",
      } });
    }
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ success: true, service: "cenpaya-gateway" }, 200);
    if (isInternalPath(url.pathname) && origin) return json({ success: false, error: "internal_route_forbidden" }, 403);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (env.RATE_LIMITER && !isInternalPath(url.pathname)) {
      try {
        const decision = await env.RATE_LIMITER.limit({ key: ip + ":" + url.pathname.split("/").slice(0, 4).join("/") });
        if (!decision.success) return json({ success: false, error: "rate_limited" }, 429);
      } catch (error) {
        console.error("gateway_rate_limit_unavailable", String(error));
        return json({ success: false, error: "temporarily_unavailable" }, 503);
      }
    }
    const target = selectTarget(url.pathname, request.method);
    let service: Fetcher | undefined;
    if (target) service = env[target as Target];
    else if (env.API_CORE && env.LEGACY_FALLBACK !== "off") {
      console.warn("gateway_legacy_fallback", request.method, url.pathname);
      service = env.API_CORE;
    }
    if (!service) return json({ success: false, error: "not_found" }, 404);
    try {
      const response = await service.fetch(cleanRequest(request, url.pathname));
      if (!origin) return response;
      const headers = new Headers(response.headers);
      headers.set("Access-Control-Allow-Origin", origin);
      headers.set("Access-Control-Allow-Credentials", "true");
      headers.set("Vary", "Origin");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      console.error("gateway_upstream_failure", target ?? "legacy", String(error));
      return json({ success: false, error: "upstream_unavailable" }, 503);
    }
  },
};
