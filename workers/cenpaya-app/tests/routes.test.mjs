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

test("legacy non-financial paths remain compatibility-routed until direct Supabase replacements pass", () => {
  for (const path of [
    "/api/market/listings", "/api/posts", "/api/feed", "/api/me/profile",
    "/api/follows", "/api/countries", "/api/legal", "/api/support",
  ]) assert.equal(selectAppTarget(path, "GET"), "FINANCIAL", path);
});

test("chat notifications and app-owned media, AI and admin stay in cenpaya-app", () => {
  assert.equal(selectAppTarget("/api/chat/threads", "GET"), "CHAT");
  assert.equal(selectAppTarget("/api/notifications", "POST"), "CHAT");
  assert.equal(selectAppTarget("/api/media/upload", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/ai/assistant", "POST"), "PLATFORM");
  assert.equal(selectAppTarget("/api/v1/admin/settings", "GET"), "PLATFORM");
});

test("unknown routes are not sent to another Worker", () => {
  assert.equal(selectAppTarget("/api/not-a-real-route", "GET"), null);
});
