import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  signHmacJwt,
  signSupabasePaymentWorkerJwt,
  verifyHs256Jwt,
} from "../.test-build/jwt.js";

const secret = "test-only-supabase-payment-secret-with-more-than-32-bytes";
const userId = "8d4c4d42-5b92-4bd3-9f9d-8f3e8f9e5c11";

function decodePayload(token) {
  const segment = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(segment + "=".repeat((4 - segment.length % 4) % 4)));
}

void describe("provider callback JWT verification", () => {
  void it("accepts a valid HS256 callback token", async () => {
    const token = await signHmacJwt({ reference: "provider-ref", exp: 1_900_000_000 }, secret);
    const claims = await verifyHs256Jwt(token, secret);
    assert.equal(claims.reference, "provider-ref");
  });

  void it("rejects a tampered callback signature", async () => {
    const token = await signHmacJwt({ reference: "provider-ref" }, secret);
    const parts = token.split(".");
    parts[2] = (parts[2][0] === "A" ? "B" : "A") + parts[2].slice(1);
    await assert.rejects(() => verifyHs256Jwt(parts.join("."), secret));
  });
});

void describe("restricted payment-worker JWT", () => {
  void it("uses the dedicated payment role and short expiry", async () => {
    const now = 1_800_000_000;
    const token = await signSupabasePaymentWorkerJwt(userId, {
      SUPABASE_JWT_ALGORITHM: "HS256",
      SUPABASE_JWT_SECRET: secret,
    }, now);
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    // The project does not permit custom Postgres roles; the Worker uses
    // the authenticated role plus a private signed app_metadata capability.
    assert.equal(claims.role, "authenticated");
    assert.deepEqual(claims.app_metadata, { cenpaya_payment_worker: true });
    assert.equal(claims.sub, userId);
    assert.equal(claims.exp - claims.iat, 60);
  });
});
