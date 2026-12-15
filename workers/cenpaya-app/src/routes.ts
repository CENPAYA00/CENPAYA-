export type AppTarget = "AUTH" | "FINANCIAL" | "CHAT" | "PLATFORM" | "SOCIAL";
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/**
 * Public routing map for the three-Worker architecture.
 * Social and profile data are stored in Supabase and served through the App Worker's
 * authenticated Supabase SQL adapter. Financial actions are routed to cenpaya-supabase.
 * Chat remains in cenpaya-app because it performs pre-save moderation and
 * offline-recipient push delivery.
 */
export function selectAppTarget(rawPath: string, rawMethod: string): AppTarget | null {
  const path = rawPath.replace(/\/+$/, "") || "/";
  const method = rawMethod.toUpperCase();

  // These endpoints now use the authenticated Supabase client directly.
  // Do not forward them through either application or financial Worker.
  if ((path === "/api/posts" && method === "POST") ||
      /^\/api\/posts\/[^/]+\/(?:like|save|my-state)$/.test(path) ||
      (path === "/api/market/listings" && method === "POST") ||
      (path === "/api/market/categories" && method === "GET") ||
      (path === "/api/market/my-listings" && method === "GET") ||
      (path === "/api/market/my-services" && method === "GET") ||
      (path === "/api/v1/me/payment-preferences" && (method === "GET" || method === "PATCH"))) return null;

  if (is(path, "/api/auth") || is(path, "/api/session")) return "AUTH";

  // App-owned operational capabilities: moderation/admin, media, AI and cache.
  if (is(path, "/api/admin") || is(path, "/api/team") || is(path, "/api/moderation") ||
      is(path, "/api/staff/tasks") || is(path, "/api/v1/admin") || is(path, "/api/control")) return "PLATFORM";

  // App-owned media and AI capabilities must precede broad /api/me and /api/chat matches.
  if (path === "/api/chat/media" || is(path, "/api/chat/videos") ||
      is(path, "/api/media") || is(path, "/api/videos") || is(path, "/api/video-assets") ||
      path === "/api/reels" || path === "/api/posts/media" || path === "/api/me/media" ||
      path === "/api/market/media" || is(path, "/api/ai") || path === "/api/search" ||
      /^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path)) return "PLATFORM";

  // Chat is the only social capability that remains Worker-mediated.
  if (is(path, "/api/notifications") || is(path, "/api/push") || is(path, "/internal/notifications") ||
      is(path, "/api/chat") || is(path, "/api/messages")) return "CHAT";

  // Social and profile APIs run in the App Worker with Supabase-backed SQL.
  // The financial Worker intentionally rejects these non-financial endpoints.
  if (is(path, "/api/feed") || is(path, "/api/posts") || is(path, "/api/me") ||
      is(path, "/api/profile") || is(path, "/api/profiles") || is(path, "/api/follows") ||
      is(path, "/api/follow") || is(path, "/api/social") || is(path, "/api/saved") ||
      is(path, "/api/app-settings") || path === "/api/countries") return "SOCIAL";

  // Social, feed, marketplace, escrow and all other data domains go to Supabase.
  if (is(path, "/api/v1") || is(path, "/api/ads") ||
      is(path, "/api/feed") || path === "/api/me/feed-interests" ||
      path === "/api/posts" || is(path, "/api/me") || is(path, "/api/profile") ||
      is(path, "/api/profiles") || is(path, "/api/follows") || is(path, "/api/follow") ||
      is(path, "/api/social") || is(path, "/api/community") || is(path, "/api/saved") ||
      is(path, "/api/legal") || path === "/api/countries" || is(path, "/api/app-settings") ||
      is(path, "/api/groups") || path === "/api/reports" || path === "/api/report-reasons" ||
      is(path, "/api/support") || path === "/api/staff/profile" || is(path, "/api/staff/tickets") ||
      is(path, "/api/config") || is(path, "/api/market") || is(path, "/api/marketplace") ||
      is(path, "/api/listings") || is(path, "/api/listing") || is(path, "/api/products") ||
      path === "/internal/v1/marketplace/order-events") return "FINANCIAL";

  // The entire financial and escrow domain is owned by cenpaya-supabase.
  if (is(path, "/api/v1") || is(path, "/api/ads")) return "FINANCIAL";
  return null;
}
