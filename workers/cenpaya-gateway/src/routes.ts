/**
 * Public route ownership map for the six-Worker deployment.
 * Every public path resolves to one of five private domain services; Gateway is the only public entry.
 */
export type Target = "AUTH" | "SOCIAL" | "COMMERCE" | "PLATFORM" | "FINANCIAL";
const is = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

export function selectTarget(rawPath: string, rawMethod: string): Target | null {
  const path = rawPath.replace(/\/+$/, "") || "/";
  const method = rawMethod.toUpperCase();

  if (is(path, "/api/auth") || is(path, "/api/session")) return "AUTH";

  // Internal events and chat/notification/feed features are part of Social.
  if (is(path, "/api/notifications") || is(path, "/api/push") || is(path, "/internal/notifications") || is(path, "/api/feed") ||
      path === "/api/me/feed-interests") return "SOCIAL";

  // Media and video are Platform-owned, including upload endpoints nested under other domains.
  if (path === "/api/chat/media" || is(path, "/api/chat/videos") ||
      is(path, "/api/media") || is(path, "/api/videos") || is(path, "/api/video-assets") ||
      path === "/api/reels" || path === "/api/posts/media" || path === "/api/me/media" ||
      path === "/api/market/media") return "PLATFORM";

  if (is(path, "/api/chat") || is(path, "/api/messages")) return "SOCIAL";

  // AI routes are Platform-owned; keep the listing AI route ahead of marketplace matching.
  if (/^\/api\/market\/listings\/[^/]+\/ai-indicator$/.test(path) ||
      is(path, "/api/ai") || path === "/api/search") return "PLATFORM";

  if (path === "/internal/v1/marketplace/order-events") return "COMMERCE";
  if (is(path, "/api/market") || is(path, "/api/marketplace") || is(path, "/api/listings") ||
      is(path, "/api/listing") || is(path, "/api/products") ||
      (path === "/api/posts" && method === "POST")) return "COMMERCE";

  if (is(path, "/api/admin") || is(path, "/api/team") || is(path, "/api/moderation") ||
      is(path, "/api/staff/tasks") || is(path, "/api/v1/admin") || is(path, "/api/control")) return "PLATFORM";

  if (is(path, "/api/v1/referrals") || path === "/api/v1/me/referrals" ||
      is(path, "/api/v1/boosts") || is(path, "/api/v1/subscriptions") ||
      is(path, "/api/referrals") || is(path, "/api/boosts") ||
      is(path, "/api/subscriptions") || is(path, "/api/ads")) return "COMMERCE";

  if (is(path, "/api/v1/orders") || is(path, "/api/v1/service-orders") ||
      is(path, "/api/v1/escrow") || path === "/api/v1/checkout/service-orders" ||
      path === "/api/v1/me/disputes/active-count") return "COMMERCE";

  if (is(path, "/api/me") || is(path, "/api/profile") || is(path, "/api/profiles") ||
      is(path, "/api/follows") || is(path, "/api/follow") || is(path, "/api/social") ||
      is(path, "/api/community") || is(path, "/api/posts") || is(path, "/api/saved") ||
      is(path, "/api/legal") || path === "/api/countries" || is(path, "/api/app-settings") ||
      is(path, "/api/groups") || path === "/api/reports" || path === "/api/report-reasons" ||
      is(path, "/api/support") || path === "/api/staff/profile" || is(path, "/api/staff/tickets") ||
      is(path, "/api/config")) return "SOCIAL";

  if (is(path, "/api/v1")) return "FINANCIAL";
  return null;
}

/** Only these exact routes may carry trusted internal headers through the public gateway. */
export function isInternalPath(path: string): boolean {
  return path === "/internal/notifications/events" || path === "/internal/v1/marketplace/order-events";
}
