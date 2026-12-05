import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSessionExchange } from "../.test-build/supabase-auth.js";

const USER_ID = "8634c1c5-d961-4d0c-907a-300a75daca74";
const FAKE_JWT = "eyJhbGciOiJFUzI1NiJ9." + "a".repeat(60) + "." + "b".repeat(60);

function makeDb({ existing = null, sameEmail = null } = {}) {
  const inserted = [];
  return {
    inserted,
    prepare(sql) {
      const statement = {
        bind(...values) { statement.values = values; return statement; },
        async first() {
          if (sql.includes("INSERT INTO rate_limits")) return { count: 1 };
          if (sql.includes("FROM users WHERE id=?")) return existing;
          if (sql.includes("lower(email)=?")) return sameEmail;
          return null;
        },
        async run() { if (sql.includes("INSERT INTO user_sessions")) inserted.push(statement.values); return { meta: { changes: 1 } }; },
      };
      return statement;
    },
  };
}
const exchange = (token, env) => {
  const request = new Request("https://api.test/api/session/exchange", { method: "POST", headers: token ? { Authorization: "Bearer " + token } : {} });
  return handleSessionExchange(request, env, "/api/session/exchange", "POST");
};
const withSupabase = (body, status = 200) => { globalThis.fetch = async () => new Response(JSON.stringify(body), { status }); };
const baseEnv = (db) => ({ DB: db, SUPABASE_URL: "https://x.supabase.co", SUPABASE_ANON_KEY: "anon" });
const activeUser = { id: USER_ID, username: "samuel", display_name: "Samuel", email: "s@x.com", email_verified: 1, phone_verified: 0, role: "owner", account_status: "active", banned: 0, onboarding_completed: 1 };

test("ignores every other path", async () => {
  const r = await handleSessionExchange(new Request("https://api.test/api/me"), baseEnv(makeDb()), "/api/me", "GET");
  assert.equal(r, null);
});

test("rejects a missing or non-JWT token", async () => {
  assert.equal((await exchange("", baseEnv(makeDb()))).status, 401);
  assert.equal((await exchange("not-a-jwt", baseEnv(makeDb()))).status, 401);
});

test("rejects a token Supabase does not accept", async () => {
  withSupabase({ msg: "invalid" }, 401);
  assert.equal((await exchange(FAKE_JWT + "1", baseEnv(makeDb()))).status, 401);
});

test("issues a short API session for an existing user with the same id", async () => {
  withSupabase({ id: USER_ID, email: "s@x.com", email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: {} });
  const db = makeDb({ existing: activeUser });
  const response = await exchange(FAKE_JWT + "2", baseEnv(db));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.token.length, 64);
  assert.equal(body.expires_in, 900);
  assert.equal(body.user.id, USER_ID);
  assert.equal(db.inserted.length, 1);
});

test("refuses to merge a Supabase profile that has the same email but a different id", async () => {
  withSupabase({ id: USER_ID, email: "s@x.com", email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: {} });
  const db = makeDb({ existing: null, sameEmail: { id: "11111111-1111-4111-8111-111111111111" } });
  const response = await exchange(FAKE_JWT + "3", baseEnv(db));
  assert.equal(response.status, 409);
  assert.equal(db.inserted.length, 0);
});

test("refuses banned or inactive accounts", async () => {
  withSupabase({ id: USER_ID, email: "s@x.com", email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: {} });
  const db = makeDb({ existing: { ...activeUser, banned: 1 } });
  assert.equal((await exchange(FAKE_JWT + "4", baseEnv(db))).status, 403);
});

test("refuses an unverified Supabase email", async () => {
  withSupabase({ id: USER_ID, email: "s@x.com", email_confirmed_at: null, confirmed_at: null, user_metadata: {} });
  const response = await exchange(FAKE_JWT + "6", baseEnv(makeDb({ existing: activeUser })));
  assert.equal(response.status, 403);
});

test("is unavailable until SUPABASE_URL and SUPABASE_ANON_KEY are configured", async () => {
  assert.equal((await exchange(FAKE_JWT + "5", { DB: makeDb() })).status, 401);
});
