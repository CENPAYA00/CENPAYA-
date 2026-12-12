import { isInternalPath, selectTarget, type Target } from "./routes.js";
interface Env {
  ALLOWED_ORIGINS?: string;
  RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  AUTH: Fetcher; SOCIAL: Fetcher; COMMERCE: Fetcher; PLATFORM: Fetcher; FINANCIAL: Fetcher;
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
/** Adds CORS headers to every response, including Gateway-generated errors. */
function withCors(response: Response, origin: string | null, env: Env): Response {
  if (!origin || !origins(env).includes(origin) || response.headers.has("Access-Control-Allow-Origin")) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.append("Vary", "Origin");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return withCors(await handle(request, env), request.headers.get("Origin"), env);
}
async function handle(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const allowed = origins(env);
    if (origin && !allowed.includes(origin)) return json({ success: false, error: "origin_not_allowed" }, 403);
    if (request.method === "OPTIONS") {
      if (!origin || !allowed.includes(origin)) return json({ success: false, error: "origin_not_allowed" }, 403);
      return new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": request.headers.get("Access-Control-Request-Headers") || "Content-Type,Authorization",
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
      console.error("gateway_upstream_failure", target ?? "unmapped", String(error));
      return json({ success: false, error: "upstream_unavailable" }, 503);
    }
  },
};
