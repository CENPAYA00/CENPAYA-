import { isInternalPath, selectTarget, type Target } from "./routes.js";

interface Env {
  ALLOWED_ORIGINS?: string;
  RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  AUTH: Fetcher; SOCIAL: Fetcher; COMMERCE: Fetcher; PLATFORM: Fetcher; FINANCIAL: Fetcher;
}

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

const getOrigins = (env: Env) => {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  if (!allowed.includes("https://cenpaya.pages.dev")) allowed.push("https://cenpaya.pages.dev");
  if (!allowed.includes("http://localhost:5173")) allowed.push("http://localhost:5173");
  return allowed;
};

const INTERNAL_HEADERS = ["x-cenpaya-internal", "x-cenpaya-escrow-secret"];

function cleanRequest(request: Request, path: string): Request {
  if (isInternalPath(path)) return request;
  const headers = new Headers(request.headers);
  for (const name of INTERNAL_HEADERS) headers.delete(name);
  return new Request(request, { headers });
}

function withCors(response: Response, origin: string | null, env: Env): Response {
  const allowed = getOrigins(env);
  if (!origin || !allowed.includes(origin) || response.headers.has("Access-Control-Allow-Origin")) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.append("Vary", "Origin");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return withCors(await handle(request, env), request.headers.get("Origin"), env);
  },
};

async function handle(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get("Origin");
  const allowed = getOrigins(env);
  
  if (origin && !allowed.includes(origin)) {
    return json({ success: false, error: "origin_not_allowed" }, 403);
  }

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

  // FORCE ROUTING FIX FOR POSTS & AUTH & FINANCIAL
  let target = selectTarget(url.pathname, request.method);
  if (url.pathname.startsWith('/api/session') || url.pathname.startsWith('/api/auth')) target = 'AUTH';
  if (url.pathname === '/api/posts' && request.method === 'POST') target = 'COMMERCE';
  if (url.pathname.startsWith('/api/v1/wallet') || url.pathname.startsWith('/api/v1/referrals')) target = 'FINANCIAL';

  let service: Fetcher | undefined;
  if (target) service = env[target as Target];
  
  if (!service) {
    console.error("gateway_route_not_found", url.pathname);
    return json({ success: false, error: "not_found" }, 404);
  }

  try {
    return await service.fetch(cleanRequest(request, url.pathname));
  } catch (error) {
    console.error("gateway_upstream_failure", target ?? "unmapped", String(error));
    return json({ success: false, error: "upstream_unavailable" }, 503);
  }
}
