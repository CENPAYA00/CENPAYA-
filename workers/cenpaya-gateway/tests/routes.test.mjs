import test from "node:test";
import assert from "node:assert/strict";
import { isInternalPath, selectTarget } from "../src/routes.ts";
const cases = [
  ["/api/session/exchange","POST","AUTH"],["/api/auth/verification/email/verify","POST","AUTH"],
  ["/api/notifications","GET","CHAT"],["/api/push/subscriptions","POST","CHAT"],["/internal/notifications/events","POST","CHAT"],
  ["/api/chat/threads","GET","CHAT"],["/api/chat/media","POST","STORAGE"],["/api/chat/videos/abc","GET","STORAGE"],
  ["/api/feed","GET","FEED"],["/api/feed/sponsored","GET","FEED"],["/api/me/feed-interests","PATCH","FEED"],
  ["/api/market/listings","GET","MARKETPLACE"],["/api/market/orders/123","GET","MARKETPLACE"],["/api/market/media","POST","STORAGE"],
  ["/api/market/listings/abc/ai-indicator","GET","AI"],["/api/market/search","GET","MARKETPLACE"],
  ["/api/posts","POST","MARKETPLACE"],["/api/posts","GET","SOCIAL"],["/api/posts/mine","GET","SOCIAL"],["/api/posts/media","POST","STORAGE"],
  ["/api/me","GET","SOCIAL"],["/api/me/privacy","PATCH","SOCIAL"],["/api/me/media","POST","STORAGE"],
  ["/api/profiles/search","GET","SOCIAL"],["/api/groups","GET","SOCIAL"],["/api/support/tickets","POST","SOCIAL"],
  ["/api/reports","POST","SOCIAL"],["/api/report-reasons","GET","SOCIAL"],["/api/legal/terms","GET","SOCIAL"],["/api/countries","GET","SOCIAL"],
  ["/api/app-settings/video_posts_enabled","GET","SOCIAL"],["/api/config/features","GET","SOCIAL"],["/api/saved/folders","GET","SOCIAL"],
  ["/api/reels","GET","STORAGE"],["/api/videos/upload-intent","POST","STORAGE"],["/api/video-assets/upload-intent","POST","STORAGE"],
  ["/api/ai/assistant/chat","POST","AI"],["/api/search","GET","AI"],
  ["/api/admin/features","GET","ADMIN"],["/api/admin/reports","GET","ADMIN"],["/api/team/tasks","GET","ADMIN"],["/api/staff/tasks","GET","ADMIN"],
  ["/api/staff/tickets","GET","SOCIAL"],["/api/staff/profile","GET","SOCIAL"],
  ["/api/v1/admin/settings","GET","CONTROL"],["/api/v1/admin/moderation/flags","GET","CONTROL"],
  ["/api/v1/boosts","POST","GROWTH"],["/api/v1/boosts/tiers","GET","GROWTH"],["/api/v1/boosts/campaigns","GET","GROWTH"],
  ["/api/v1/subscriptions","POST","GROWTH"],["/api/v1/referrals","GET","GROWTH"],
  ["/api/v1/orders","GET","ESCROW"],["/api/v1/service-orders/x","GET","ESCROW"],["/api/v1/checkout/service-orders","POST","ESCROW"],
  ["/api/v1/me/disputes/active-count","GET","ESCROW"],["/api/v1/checkout/quote","POST","FINANCIAL"],["/api/v1/checkout/orders","POST","FINANCIAL"],
  ["/api/v1/wallet","GET","FINANCIAL"],["/api/v1/wallet/topups","POST","FINANCIAL"],["/api/v1/me/profile","GET","FINANCIAL"],
  ["/api/v1/me/payment-preferences","GET","FINANCIAL"],["/internal/v1/marketplace/order-events","POST","MARKETPLACE"],
];
for (const [path, method, want] of cases) test(`${method} ${path} -> ${want}`, () => assert.equal(selectTarget(path, method), want));
test("unknown path has no owner", () => assert.equal(selectTarget("/api/nope", "GET"), null));
test("only the two approved internal endpoints are privileged", () => {
  assert.equal(isInternalPath("/internal/notifications/events"), true);
  assert.equal(isInternalPath("/internal/v1/marketplace/order-events"), true);
  assert.equal(isInternalPath("/internal/anything-else"), false);
});
