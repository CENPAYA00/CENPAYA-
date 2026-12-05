import { test } from "node:test";
import assert from "node:assert/strict";
import { toPostgres, createDb } from "../.test-build/supabase-db.js";

test("translator rewrites SQLite constructs", () => {
  const t = (s) => toPostgres(s);
  assert.match(t("SELECT * FROM x WHERE id=? AND a=?"), /\$1.*\$2/);
  assert.match(t("INSERT OR IGNORE INTO feature_flags(key,enabled) VALUES(?,0)"), /ON CONFLICT DO NOTHING/);
  assert.match(t("SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now')"), /now\(\)/);
  assert.match(t("SELECT ifnull(a,1) FROM t"), /coalesce/i);
  assert.doesNotMatch(t("SELECT '?' AS q, ? AS p"), /'\$1'/);
});

test("adapter calls api_exec with sql/params and normalizes rows", async () => {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body), headers: init.headers });
    return new Response(JSON.stringify({ rows: [{ id: "1", ok: true }], changes: 1 }), { status: 200 });
  };
  const db = createDb({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srv" }, fetcher);
  const row = await db.prepare("SELECT id FROM users WHERE id=?").bind("1").first();
  assert.equal(calls[0].url, "https://x.supabase.co/rest/v1/rpc/api_exec");
  assert.deepEqual(calls[0].body.p_params, ["1"]);
  assert.equal(row.id, "1");
  assert.equal(row.ok, 1);
});

test("batch uses api_exec_batch", async () => {
  let url = "";
  const fetcher = async (u) => { url = String(u); return new Response(JSON.stringify([{ rows: [], changes: 1 }, { rows: [], changes: 2 }]), { status: 200 }); };
  const db = createDb({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srv" }, fetcher);
  const out = await db.batch([db.prepare("DELETE FROM a WHERE id=?").bind("1"), db.prepare("DELETE FROM b WHERE id=?").bind("1")]);
  assert.ok(url.endsWith("/api_exec_batch"));
  assert.equal(out.length, 2);
});
