import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./index.mjs";

const env = { D1_INTERNAL_CALL_SECRET: "test-secret", BREVO_API_KEY: "brevo-test" };
const request = (body, secret = "test-secret", method = "POST") => new Request("https://otp.internal/send", {
  method, headers: { "Content-Type": "application/json", "X-CenPaya-Internal-Secret": secret },
  body: method === "POST" ? JSON.stringify(body) : undefined
});

test("rejects requests without the internal shared secret", async () => {
  const response = await worker.fetch(request({}, ""), env);
  assert.equal(response.status, 401);
});

test("rejects malformed OTP payloads", async () => {
  const response = await worker.fetch(request({ channel: "email", destination: "bad", code: "12", purpose: "verify_email" }), env);
  assert.equal(response.status, 400);
});

test("rejects unsupported SMS delivery", async () => {
  const response = await worker.fetch(request({ channel: "sms", destination: "+123456789", code: "123456", purpose: "verify_phone" }), env);
  assert.equal(response.status, 400);
});

test("rejects non-POST methods", async () => {
  const response = await worker.fetch(request({}, "test-secret", "GET"), env);
  assert.equal(response.status, 405);
});
