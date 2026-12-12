import type { Env } from "../../shared/src/types.js";
import { withDb } from "../../shared/src/worker-context.js";
import marketplace from "../modules/marketplace/src/index.js";
import growth from "../modules/growth/src/index.js";
import escrow from "../modules/escrow/src/index.js";

interface CommerceEnv extends Env {
  FINANCIAL: Fetcher;
  ESCROW_INTERNAL_SECRET?: string;
}

const notFound = () => new Response(JSON.stringify({ success: false, error: "not_found" }), {
  status: 404, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

function owner(path: string, method: string): "marketplace" | "growth" | "escrow" | null {
  if (path === "/internal/v1/marketplace/order-events") return "marketplace";
  
  // POST /api/posts is owned by Marketplace module in this worker
  if ((path === "/api/posts" && method === "POST") || 
      is(path, "/api/market") || 
      is(path, "/api/marketplace") || 
      is(path, "/api/listings") ||
      is(path, "/api/listing") || 
      is(path, "/api/products")) {
    return "marketplace";
  }

  if (is(path, "/api/v1/referrals") || path === "/api/v1/me/referrals" ||
      is(path, "/api/v1/boosts") || is(path, "/api/v1/subscriptions") ||
      is(path, "/api/referrals") || is(path, "/api/boosts") ||
      is(path, "/api/subscriptions") || is(path, "/api/ads")) {
    return "growth";
  }

  if (is(path, "/api/v1/orders") || is(path, "/api/v1/service-orders") ||
      is(path, "/api/v1/escrow") || path === "/api/v1/checkout/service-orders" ||
      path === "/api/v1/me/disputes/active-count") {
    return "escrow";
  }

  return null;
}

export default {
  async fetch(request: Request, raw: CommerceEnv): Promise<Response> {
    const env = { ...withDb(raw), FINANCIAL: raw.FINANCIAL, ESCROW_INTERNAL_SECRET: raw.ESCROW_INTERNAL_SECRET } as CommerceEnv;
    const path = new URL(request.url).pathname.replace(/\/$/, "") || "/";
    const target = owner(path, request.method.toUpperCase());
    
    if (!target) {
      return notFound();
    }
    
    try {
      if (target === "marketplace") return marketplace.fetch(request, env);
      if (target === "growth") return growth.fetch(request, env);
      if (target === "escrow") return escrow.fetch(request, env);
    } catch (error) {
       console.error("Commerce Worker Module Error:", error);
       return new Response(JSON.stringify({ success: false, error: "module_crash" }), { status: 500, headers: { "Content-Type": "application/json" }});
    }
    
    return notFound();
  },
};
