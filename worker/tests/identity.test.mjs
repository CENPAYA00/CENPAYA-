import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { authenticateSupabaseUser, IdentityError } from "../.test-build/identity.js";

const userId = "8d4c4d42-5b92-4bd3-9f9d-8f3e8f9e5c11";
const env = { SUPABASE_URL: "https://project.supabase.co", SUPABASE_ANON_KEY: "test-anon-key" };
const request = () => new Request("https://worker.test/api/v1/wallet", {
  headers: { Authorization: "Bearer valid-supabase-access-token-for-tests" },
});

void describe("direct Supabase Auth identity verification", () => {
  void it("rejects a missing bearer token without making a network request", async () => {
    let calls = 0;
    await assert.rejects(
      () => authenticateSupabaseUser(new Request("https://worker.test/api/v1/wallet"), env, async () => { calls++; return new Response(); }),
      (error) => error instanceof IdentityError && error.status === 401,
    );
    assert.equal(calls, 0);
  });

  void it("rejects invalid or expired Supabase access tokens", async () => {
    await assert.rejects(
      () => authenticateSupabaseUser(request(), env, async () => new Response("{}", { status: 401 })),
      (error) => error instanceof IdentityError && error.status === 401,
    );
  });

  void it("requires an existing matching public.users profile", async () => {
    let calls = 0;
    const fetcher = async () => {
      calls++;
      return calls === 1
        ? Response.json({ id: userId })
        : Response.json([]);
    };
    await assert.rejects(
      () => authenticateSupabaseUser(request(), env, fetcher),
      (error) => error instanceof IdentityError && error.status === 403,
    );
    assert.equal(calls, 2);
  });

  void it("uses the verified Supabase Auth UUID and original access token", async () => {
    const calls = [];
    const fetcher = async (input, init) => {
      calls.push({ url: String(input), headers: new Headers(init?.headers) });
      return calls.length === 1
        ? Response.json({ id: userId })
        : Response.json([{ id: userId }]);
    };
    const identity = await authenticateSupabaseUser(request(), env, fetcher);
    assert.equal(identity.userId, userId);
    assert.ok(identity.supabase);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, "https://project.supabase.co/auth/v1/user");
    assert.match(calls[1].url, /\/rest\/v1\/users\?/);
    for (const call of calls) {
      assert.equal(call.headers.get("apikey"), "test-anon-key");
      assert.equal(call.headers.get("authorization"), "Bearer valid-supabase-access-token-for-tests");
    }
  });
});
