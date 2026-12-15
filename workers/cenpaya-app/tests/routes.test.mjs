import test from "node:test";
import assert from "node:assert/strict";
import { selectAppTarget } from "../src/routes.ts";

test("auth routes are owned by cenpaya-auth", () => {
  assert.equal(selectAppTarget("/api/auth/verification/email/signup", "POST"), "AUTH");
  assert.equal(selectAppTarget("/api/session/exchange", "POST"), "AUTH");
});

test("financial routes are owned by cenpaya-supabase", () => {
  for (const path of [
    "/api/v1/wallet", "/api/v1/referrals", "/api/v1/boosts/tiers",
    "/api/v1/boosts/campaigns", "/api/v1/subscriptions", "/api/v1/checkout/quote",
    "/api/v1/payment-methods", "/api/v1/transactions", "/api/v1/orders",
    "/api/v1/checkout/service-orders",
  ]) assert.equal(selectAppTarget(path, "GET"), "FINANCIAL", path);
});

test("post, marketplace and payment-preference data operations bypass Workers", () => {
  for (const [path, method] of [
    ["/api/posts", "POST"],
    ["/api/posts/post-1/like", "POST"],
    ["/api/posts/post-1/like", "DELETE"],
    ["/api/posts/post-1/save", "POST"],
    ["/api/posts/post-1/save", "DELETE"],
    ["/api/posts/post-1/my-state", "GET"],
    ["/api/market/listings", "POST"],
    ["/api/market/categories", "GET"],
    ["/api/market/my-listings", "GET"],
    ["/api/market/my-services", "GET"],
    ["/api/v1/me/payment-preferences", "GET"],
    ["/api/v1/me/payment-preferences", "PATCH"],
  ]) assert.equal(selectAppTarget(path, method), null, path + " " + method);
});

test("remaining screen-used post and marketplace routes stay Worker-routed", () => {
  assert.equal(selectAppTarget("/api/posts/post-1", "GET"), "SOCIAL");
  assert.equal(selectAppTarget("/api/posts/post-1/comments", "POST"), "SOCIAL");
  assert.equal(selectAppTarget("/api/posts/saved", "GET"), "SOCIAL");
  assert.equal(selectAppTarget("/api/market/listings/post-1/packages", "GET"), "FINANCIAL");
  assert.equal(selectAppTarget("/api/market/listings/post-1", "GET"), "FINANCIAL");
  assert.equal(selectAppTarget("/api/feed", "GET"), "SOCIAL");
  assert.equal(selectAppTarget("/api/me/profile", "PATCH"), "SOCIAL");
});

test("chat notifications and app-owned media, AI and admin stay in cenpaya-app", () => {
  assert.equal(selectAppTarget("/api/chat/threads", "GET"), "CHAT");
  assert.equal(selectAppTarget("/api/notifications", "POST"), "CHAT");
  assert.equal(selectAppTarget("/api/media/upload", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/posts/media", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/market/media", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/videos/upload-intent", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/video-assets/upload-intent", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/ai/assistant", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/v1/admin/settings", "GET"), "PLATFORM");
});

test("unknown routes are not sent to another Worker", () => {
  assert.equal(selectAppTarget("/api/not-a-real-route", "GET"), null);
});
