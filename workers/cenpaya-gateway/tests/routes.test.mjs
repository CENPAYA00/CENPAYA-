import test from "node:test";
import assert from "node:assert/strict";
import { isInternalPath, selectTarget } from "../src/routes.ts";
const cases = [
  ["/api/session/exchange","POST","AUTH"],["/api/auth/verification/email/verify","POST","AUTH"],
  ["/api/notifications","GET","SOCIAL"],["/api/push/subscriptions","POST","SOCIAL"],["/internal/notifications/events","POST","SOCIAL"],
  ["/api/chat/threads","GET","SOCIAL"],["/api/chat/media","POST","PLATFORM"],["/api/chat/videos/abc","GET","PLATFORM"],
  ["/api/feed","GET","SOCIAL"],["/api/feed/sponsored","GET","SOCIAL"],["/api/me/feed-interests","PATCH","SOCIAL"],
  ["/api/market/listings","GET","COMMERCE"],["/api/market/orders/123","GET","COMMERCE"],["/api/market/media","POST","PLATFORM"],
  ["/api/market/listings/abc/ai-indicator","GET","PLATFORM"],["/api/market/search","GET","COMMERCE"],
  ["/api/posts","POST","COMMERCE"],["/api/posts","GET","SOCIAL"],["/api/posts/mine","GET","SOCIAL"],["/api/posts/media","POST","PLATFORM"],
  ["/api/me","GET","SOCIAL"],["/api/me/privacy","PATCH","SOCIAL"],["/api/me/media","POST","PLATFORM"],
  ["/api/profiles/search","GET","SOCIAL"],["/api/groups","GET","SOCIAL"],["/api/support/tickets","POST","SOCIAL"],
  ["/api/reports","POST","SOCIAL"],["/api/report-reasons","GET","SOCIAL"],["/api/legal/terms","GET","SOCIAL"],["/api/countries","GET","SOCIAL"],
  ["/api/app-settings/video_posts_enabled","GET","SOCIAL"],["/api/config/features","GET","SOCIAL"],["/api/saved/folders","GET","SOCIAL"],
  ["/api/reels","GET","PLATFORM"],["/api/videos/upload-intent","POST","PLATFORM"],["/api/video-assets/upload-intent","POST","PLATFORM"],
  ["/api/ai/assistant/chat","POST","PLATFORM"],["/api/search","GET","PLATFORM"],
  ["/api/admin/features","GET","PLATFORM"],["/api/admin/reports","GET","PLATFORM"],["/api/team/tasks","GET","PLATFORM"],["/api/staff/tasks","GET","PLATFORM"],
  ["/api/staff/tickets","GET","SOCIAL"],["/api/staff/profile","GET","SOCIAL"],
  ["/api/v1/admin/settings","GET","PLATFORM"],["/api/v1/admin/moderation/flags","GET","PLATFORM"],
  ["/api/v1/boosts","POST","COMMERCE"],["/api/v1/boosts/tiers","GET","COMMERCE"],["/api/v1/boosts/campaigns","GET","COMMERCE"],
  ["/api/v1/subscriptions","POST","COMMERCE"],["/api/v1/referrals","GET","COMMERCE"],
  ["/api/v1/orders","GET","COMMERCE"],["/api/v1/service-orders/x","GET","COMMERCE"],["/api/v1/checkout/service-orders","POST","COMMERCE"],
  ["/api/v1/me/disputes/active-count","GET","COMMERCE"],["/api/v1/checkout/quote","POST","FINANCIAL"],["/api/v1/checkout/orders","POST","FINANCIAL"],
  ["/api/v1/wallet","GET","FINANCIAL"],["/api/v1/wallet/topups","POST","FINANCIAL"],["/api/v1/me/profile","GET","FINANCIAL"],
  ["/api/v1/me/payment-preferences","GET","FINANCIAL"],["/internal/v1/marketplace/order-events","POST","COMMERCE"],
];
for (const [path, method, want] of cases) test(`${method} ${path} -> ${want}`, () => assert.equal(selectTarget(path, method), want));
test("unknown path has no owner", () => assert.equal(selectTarget("/api/nope", "GET"), null));
test("only the two approved internal endpoints are privileged", () => {
  assert.equal(isInternalPath("/internal/notifications/events"), true);
  assert.equal(isInternalPath("/internal/v1/marketplace/order-events"), true);
  assert.equal(isInternalPath("/internal/anything-else"), false);
});
