import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handleAuthenticatedApi } from "../.test-build/routes.js";

void describe("CenPaya financial-only API routes", () => {
  const userId = "8d4c4d42-5b92-4bd3-9f9d-8f3e8f9e5c11";
  const sellerId = "9d4c4d42-5b92-4bd3-9f9d-8f3e8f9e5c12";

  void it("derives wallet and escrow ownership from the authenticated identity", async () => {
    const filteredUsers = [];
    const rows = {
      user_balances: [],
      wallets: { available_funds: 1250, referral_earnings_available: 0 },
      buyer_escrow_summary: null,
    };
    const supabase = {
      from: (table) => {
        assert.ok(Object.prototype.hasOwnProperty.call(rows, table), "unexpected table " + table);
        const result = { data: rows[table], error: null };
        const query = {
          select: () => query,
          eq: (key, value) => { assert.equal(key, "user_id"); filteredUsers.push(value); return query; },
          order: () => query,
          abortSignal: () => query,
          maybeSingle: async () => result,
          then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
        };
        return query;
      },
    };
    const response = await handleAuthenticatedApi(
      new Request("https://worker.test/api/v1/wallet"), userId, supabase, new Headers(), {},
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.available_funds, 1250);
    assert.equal(filteredUsers.length, 3);
    assert.ok(filteredUsers.every((value) => value === userId));
  });

  void it("rejects marketplace checkout quotes for negotiable price ranges", async () => {
    const supabase = {
      from: (table) => {
        assert.equal(table, "listings");
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({ data: { price_is_range: true, price_min: 20000, price_max: 50000, price: 20000, currency_code: "XAF", seller_id: sellerId, sale_state: "available" }, error: null }),
        };
        return query;
      },
      rpc: async () => { throw new Error("fee calculation must not run for an unagreed range"); },
    };
    const response = await handleAuthenticatedApi(
      new Request("https://worker.test/api/v1/checkout/quote?listing_id=" + sellerId),
      userId, supabase, new Headers(), {},
    );
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error, "negotiable_price_requires_seller_agreement");
  });

  void it("rejects service checkout quotes for negotiable price ranges", async () => {
    const supabase = {
      from: (table) => {
        assert.equal(table, "listings");
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({ data: { price_is_range: true, price: 20000, price_min: 20000, price_max: 50000, currency_code: "XAF", listing_type: "service", seller_id: sellerId, sale_state: "available" }, error: null }),
        };
        return query;
      },
      rpc: async () => { throw new Error("fee calculation must not run for an unagreed range"); },
    };
    const response = await handleAuthenticatedApi(
      new Request("https://worker.test/api/v1/checkout/service-quote?service_id=" + sellerId),
      userId, supabase, new Headers(), {},
    );
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error, "negotiable_price_requires_seller_agreement");
  });

  void it("allows only the financial fee-setting RPC through the typed admin gateway", async () => {
    let invoked = null;
    const supabase = {
      rpc: async (name, args) => { invoked = { name, args }; return { data: { ok: true }, error: null }; },
    };
    const request = new Request("https://worker.test/api/v1/admin/rpc/admin_set_app_setting", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ args: { p_key: "fee_pct_member", p_value: "2" } }),
    });
    const response = await handleAuthenticatedApi(request, userId, supabase, new Headers(), {});
    assert.equal(response.status, 200);
    assert.equal(invoked.name, "admin_set_app_setting");
    assert.equal(invoked.args.p_key, "fee_pct_member");
  });

  void it("does not expose staff, profile or moderation APIs from the financial Worker", async () => {
    for (const path of [
      "/api/v1/staff/invitations/accept",
      "/api/v1/me/profile",
      "/api/v1/admin/users",
      "/api/v1/admin/security/password/status",
      "/api/v1/admin/settings",
      "/api/v1/admin/overview",
      "/api/v1/admin/rpc/team_update_task",
    ]) {
      const response = await handleAuthenticatedApi(
        new Request("https://worker.test" + path), userId, {}, new Headers(), {},
      );
      assert.equal(response.status, 404, path);
    }
  });
});
