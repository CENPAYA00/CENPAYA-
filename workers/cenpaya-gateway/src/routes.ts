/**
 * Public route ownership map. Pure function so it can be unit-tested without Workers runtime.
 * Every path the frontend calls must resolve to a domain Worker here; null means no owner.
 */
export type Target =
  | "AUTH" | "SOCIAL" | "CHAT" | "FEED" | "MARKETPLACE" | "STORAGE" | "AI"
  | "ADMIN" | "CONTROL" | "FINANCIAL" | "GROWTH" | "ESCROW";
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");
export function selectTarget(rawPath: string, rawMethod: string): Target | null {
  const path = rawPath.replace(/\/+$/, "") || "/";
  const method = rawMethod.toUpperCase();
  if (is(path, "/api/auth") || is(path, "/api/session")) return "AUTH";
  if (is(path, "/api/notifications") || is(path, "/api/push") || is(path, "/internal/notifications")) return "CHAT";
  if (path === "/internal/v1/marketplace/order-events") return "MARKETPLACE";
  if (path === "/api/chat/media" || is(path, "/api/chat/videos")) return "STORAGE";
  if (is(path, "/api/chat") || is(path, "/api/messages")) return "CHAT";
  if (is(path, "/api/feed") || path === "/api/me/feed-interests") return "FEED";
  if (is(path, "/api/media") || is(path, "/api/videos") || is(path, "/api/video-assets") || path === "/api/reels" ||
      path === "/api/posts/media" || path === "/api/me/media" || path === "/api/market/media") return "STORAGE";
  if (/^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path)) return "AI";
  if (is(path, "/api/ai") || path === "/api/search") return "AI";
  if (is(path, "/api/market") || is(path, "/api/marketplace") || is(path, "/api/listings") || is(path, "/api/listing") || is(path, "/api/products")) return "MARKETPLACE";
  if (path === "/api/posts" && method === "POST") return "MARKETPLACE";
  if (is(path, "/api/admin") || is(path, "/api/team") || is(path, "/api/moderation") || is(path, "/api/staff/tasks")) return "ADMIN";
  if (is(path, "/api/me") || is(path, "/api/profile") || is(path, "/api/profiles") || is(path, "/api/follows") || is(path, "/api/follow") ||
      is(path, "/api/social") || is(path, "/api/community") || is(path, "/api/posts") || is(path, "/api/saved") || is(path, "/api/legal") ||
      path === "/api/countries" || is(path, "/api/app-settings") || is(path, "/api/groups") || path === "/api/reports" ||
      path === "/api/report-reasons" || is(path, "/api/support") || path === "/api/staff/profile" || is(path, "/api/staff/tickets") ||
      is(path, "/api/config")) return "SOCIAL";
  if (is(path, "/api/v1/admin") || is(path, "/api/control")) return "CONTROL";
  if (is(path, "/api/v1/referrals") || path === "/api/v1/me/referrals" || is(path, "/api/v1/boosts") || is(path, "/api/v1/subscriptions") ||
      is(path, "/api/referrals") || is(path, "/api/boosts") || is(path, "/api/subscriptions") || is(path, "/api/ads")) return "GROWTH";
  if (is(path, "/api/v1/orders") || is(path, "/api/v1/service-orders") || is(path, "/api/v1/escrow") ||
      path === "/api/v1/checkout/service-orders" || path === "/api/v1/me/disputes/active-count") return "ESCROW";
  if (is(path, "/api/v1")) return "FINANCIAL";
  return null;
}
/** Only these exact routes are allowed to carry service credentials through the public gateway. */
export function isInternalPath(path: string): boolean {
  return path === "/internal/notifications/events" || path === "/internal/v1/marketplace/order-events";
}
