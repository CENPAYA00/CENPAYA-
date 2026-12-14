export type AppTarget = "AUTH" | "FINANCIAL" | "CHAT" | "FEED" | "MARKETPLACE" | "ESCROW" | "PLATFORM" | "SOCIAL";
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/** The only public API route map. Financial endpoints are owned by cenpaya-supabase. */
export function selectAppTarget(rawPath: string, rawMethod: string): AppTarget | null {
  const path = rawPath.replace(/\/+$/, "") || "/";
  const method = rawMethod.toUpperCase();

  if (is(path, "/api/auth") || is(path, "/api/session")) return "AUTH";

  // Admin/control-plane routes are application operations, not user finance APIs.
  if (is(path, "/api/admin") || is(path, "/api/team") || is(path, "/api/moderation") ||
      is(path, "/api/staff/tasks") || is(path, "/api/v1/admin") || is(path, "/api/control")) return "PLATFORM";

  // The complete financial domain is served by cenpaya-supabase.
  if (is(path, "/api/v1") || is(path, "/api/ads")) {
    // Order and escrow orchestration stays in the application; all balance changes,
    // payment authorization, wallet ledger writes and settlement remain Financial-owned.
    if (is(path, "/api/v1/orders") || is(path, "/api/v1/service-orders") ||
        is(path, "/api/v1/escrow") || path === "/api/v1/checkout/service-orders" ||
        path === "/api/v1/me/disputes/active-count") return "ESCROW";
    return "FINANCIAL";
  }

  // Media/video routes must be checked before the broader chat route.
  if (path === "/api/chat/media" || is(path, "/api/chat/videos") ||
      is(path, "/api/media") || is(path, "/api/videos") || is(path, "/api/video-assets") ||
      path === "/api/reels" || path === "/api/posts/media" || path === "/api/me/media" ||
      path === "/api/market/media") return "PLATFORM";

  if (is(path, "/api/notifications") || is(path, "/api/push") || is(path, "/internal/notifications") ||
      is(path, "/api/chat") || is(path, "/api/messages")) return "CHAT";
  if (is(path, "/api/feed") || path === "/api/me/feed-interests") return "FEED";

  if (/^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path) ||
      is(path, "/api/ai") || path === "/api/search") return "PLATFORM";

  if (path === "/internal/v1/marketplace/order-events" ||
      (path === "/api/posts" && method === "POST") ||
      is(path, "/api/market") || is(path, "/api/marketplace") ||
      is(path, "/api/listings") || is(path, "/api/listing") || is(path, "/api/products")) return "MARKETPLACE";

  if (is(path, "/api/me") || is(path, "/api/profile") || is(path, "/api/profiles") ||
      is(path, "/api/follows") || is(path, "/api/follow") || is(path, "/api/social") ||
      is(path, "/api/community") || is(path, "/api/posts") || is(path, "/api/saved") ||
      is(path, "/api/legal") || path === "/api/countries" || is(path, "/api/app-settings") ||
      is(path, "/api/groups") || path === "/api/reports" || path === "/api/report-reasons" ||
      is(path, "/api/support") || path === "/api/staff/profile" || is(path, "/api/staff/tickets") ||
      is(path, "/api/config")) return "SOCIAL";

  return null;
}
