import test from "node:test";
import assert from "node:assert/strict";
import { selectAppTarget } from "../src/routes.ts";

test("auth routes are owned by cenpaya-auth", () => {
  assert.equal(selectAppTarget("/api/auth/verification/email/signup", "POST"), "AUTH");
  assert.equal(selectAppTarget("/api/session/exchange", "POST"), "AUTH");
});

test("all financial routes are owned by cenpaya-supabase", () => {
  for (const path of [
    "/api/v1/wallet", "/api/v1/referrals", "/api/v1/boosts/tiers",
    "/api/v1/boosts/campaigns", "/api/v1/subscriptions", "/api/v1/checkout/quote",
    "/api/v1/payment-methods", "/api/v1/transactions",
  ]) assert.equal(selectAppTarget(path, "GET"), "FINANCIAL", path);
});

test("marketplace and escrow orchestration stay in cenpaya-app", () => {
  assert.equal(selectAppTarget("/api/market/listings", "GET"), "MARKETPLACE");
  assert.equal(selectAppTarget("/api/posts", "POST"), "MARKETPLACE");
  assert.equal(selectAppTarget("/api/v1/orders", "POST"), "ESCROW");
  assert.equal(selectAppTarget("/api/v1/checkout/service-orders", "POST"), "ESCROW");
});

test("social, media, AI and administration stay in cenpaya-app", () => {
  assert.equal(selectAppTarget("/api/feed", "GET"), "FEED");
  assert.equal(selectAppTarget("/api/chat/threads", "GET"), "CHAT");
  assert.equal(selectAppTarget("/api/media/upload", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/ai/assistant", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/v1/admin/settings", "GET"), "PLATFORM");
});
