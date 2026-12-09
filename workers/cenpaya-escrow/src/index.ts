interface Env { FINANCIAL: Fetcher; ESCROW_INTERNAL_SECRET?: string; }
function secretMatches(supplied:string,expected:string):boolean { if(!supplied||!expected||supplied.length!==expected.length)return false; let diff=0; for(let i=0;i<supplied.length;i++)diff|=supplied.charCodeAt(i)^expected.charCodeAt(i); return diff===0; }

type Route = { operation: string; allowedMethods: string[]; bodyLimit?: number };
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const json = (body: unknown, status: number, requestId?: string) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...(requestId ? { "X-CenPaya-Escrow-Request-Id": requestId } : {}),
  },
});

function classify(path: string, method: string, body?: Record<string, unknown>): Route | null {
  if (path === "/health" && method === "GET") return { operation: "health", allowedMethods: ["GET"] };
  if (path === "/api/v1/orders" && method === "GET") return { operation: "list_product_orders", allowedMethods: ["GET"] };
  if (new RegExp("^/api/v1/orders/" + UUID + "$", "i").test(path) && method === "GET") {
    return { operation: "read_product_order", allowedMethods: ["GET"] };
  }
  if (new RegExp("^/api/v1/orders/" + UUID + "/action$", "i").test(path) && method === "POST") {
    const action = body?.action;
    if (action === "mark_delivered") return { operation: "submit_product_delivery", allowedMethods: ["POST"], bodyLimit: 4096 };
    if (action === "mark_received") return { operation: "confirm_product_receipt", allowedMethods: ["POST"], bodyLimit: 4096 };
    if (action === "dispute") return { operation: "open_product_dispute", allowedMethods: ["POST"], bodyLimit: 4096 };
    return null;
  }
  if (path === "/api/v1/checkout/service-orders" && method === "POST") {
    return { operation: "create_service_escrow", allowedMethods: ["POST"], bodyLimit: 16_384 };
  }
  if (path === "/api/v1/me/disputes/active-count" && method === "GET") {
    return { operation: "read_active_dispute_count", allowedMethods: ["GET"] };
  }
  const serviceOrder = new RegExp("^/api/v1/service-orders/" + UUID + "(?:/(accept|confirm|dispute|deadline|milestones/submit|milestones/approve|milestones/revision|deadline/approve))?$", "i");
  const serviceMatch = path.match(serviceOrder);
  if (serviceMatch && (method === "GET" || method === "POST")) {
    const action = serviceMatch[2] || "read";
    if (method === "GET" && action !== "read") return null;
    if (method === "POST" && action === "read") return null;
    return { operation: "service_escrow_" + action.replaceAll("/", "_"), allowedMethods: [method], bodyLimit: 16_384 };
  }
  if (path === "/api/v1/admin/escrows" && method === "GET") {
    return { operation: "admin_list_escrows", allowedMethods: ["GET"] };
  }
  if (new RegExp("^/api/v1/admin/escrows/" + UUID + "/action$", "i").test(path) && method === "POST") {
    return { operation: "admin_escrow_resolution", allowedMethods: ["POST"], bodyLimit: 4096 };
  }
  if (new RegExp("^/api/v1/admin/orders/" + UUID + "/verify-delivery$", "i").test(path) && method === "POST") {
    return { operation: "admin_verify_delivery", allowedMethods: ["POST"], bodyLimit: 4096 };
  }
  return null;
}

async function readBoundedJson(request: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > maxBytes) return null;
  const raw = await request.clone().text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/internal/reconcile" && request.method === "POST") {
      const supplied = request.headers.get("X-CenPaya-Escrow-Secret") || "";
      if (!secretMatches(supplied, env.ESCROW_INTERNAL_SECRET || "")) {
        return json({ success: false, error: "unauthorized_internal_request" }, 401);
      }
      const headers = new Headers({ "X-CenPaya-Escrow-Secret": supplied });
      try {
        const upstream = await env.FINANCIAL.fetch(new Request("https://financial.internal/internal/escrow/reconcile", {
          method: "POST", headers,
        }));
        const responseHeaders = new Headers(upstream.headers);
        responseHeaders.set("Cache-Control", "no-store");
        return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
      } catch (error) {
        console.error("escrow_reconciliation_upstream_failed", error instanceof Error ? error.message : "unknown");
        return json({ success: false, error: "escrow_reconciliation_unavailable" }, 503);
      }
    }
    const path = url.pathname.replace(/\/$/, "") || "/";
    const method = request.method.toUpperCase();
    const requestId = crypto.randomUUID();
    if (path === "/internal/reconcile" && method === "POST") {
      const expected = env.INTERNAL_CALL_SECRET || "";
      const supplied = request.headers.get("x-cenpaya-internal") || "";
      let mismatch = expected.length ^ supplied.length;
      for (let i = 0; i < Math.max(expected.length, supplied.length); i++) mismatch |= (expected.charCodeAt(i) || 0) ^ (supplied.charCodeAt(i) || 0);
      if (!expected || mismatch !== 0) return json({ success: false, error: "unauthorized" }, 401, requestId);
      try {
        const upstream = await env.FINANCIAL.fetch(new Request("https://financial.internal/internal/escrow/reconcile", {
          method: "POST", headers: { "x-cenpaya-internal": expected },
        }));
        const responseHeaders = new Headers(upstream.headers);
        responseHeaders.set("Cache-Control", "no-store");
        responseHeaders.set("X-CenPaya-Escrow-Request-Id", requestId);
        return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
      } catch (error) {
        console.error("escrow_reconciliation_upstream_failed", JSON.stringify({ request_id: requestId, error: error instanceof Error ? error.message : "unknown" }));
        return json({ success: false, error: "escrow_reconciliation_unavailable" }, 503, requestId);
      }
    }

    if (path === "/health" && method === "GET") {
      return json({ success: true, service: "cenpaya-escrow", authority: "cenpaya-supabase-worker" }, 200, requestId);
    }

    let body: Record<string, unknown> | undefined;
    if (method === "POST") {
      const limit = path === "/api/v1/checkout/service-orders" || path.includes("/service-orders/") ? 16_384 : 4096;
      body = await readBoundedJson(request, limit) || undefined;
      if (!body) return json({ success: false, error: "invalid_or_oversized_escrow_request" }, 400, requestId);
    }

    const route = classify(path, method, body);
    if (!route || !route.allowedMethods.includes(method)) {
      return json({ success: false, error: "escrow_route_not_found" }, 404, requestId);
    }

    if (route.bodyLimit && method === "POST") {
      const encoded = JSON.stringify(body);
      if (new TextEncoder().encode(encoded).byteLength > route.bodyLimit) {
        return json({ success: false, error: "escrow_request_too_large" }, 413, requestId);
      }
    }

    const headers = new Headers(request.headers);
    headers.set("X-CenPaya-Escrow-Operation", route.operation);
    headers.set("X-CenPaya-Escrow-Request-Id", requestId);
    headers.delete("Content-Length");
    try {
      const upstream = await env.FINANCIAL.fetch(new Request(request, { headers }));
      const responseHeaders = new Headers(upstream.headers);
      responseHeaders.set("Cache-Control", "no-store");
      responseHeaders.set("X-CenPaya-Escrow-Request-Id", requestId);
      return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
    } catch (error) {
      console.error("escrow_financial_upstream_failed", JSON.stringify({ request_id: requestId, operation: route.operation, error: error instanceof Error ? error.message : "unknown" }));
      return json({ success: false, error: "escrow_service_temporarily_unavailable" }, 503, requestId);
    }
  },
};
