import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handleTeamWorkspaceRoutes } from "../.test-build/team-workspace.js";

const user = (id, role = "user") => ({ id, role, account_status: "active", banned: 0 });
function envWithFirst(firstRows = []) {
  const calls = [];
  const DB = { prepare(sql) { let values = []; return {
    bind(...args) { values = args; return this; },
    async first() { calls.push({ kind: "first", sql, values }); return firstRows.shift() ?? null; },
    async all() { calls.push({ kind: "all", sql, values }); return { results: [] }; },
    async run() { calls.push({ kind: "run", sql, values }); return { meta: { changes: 1 } }; },
  }; } };
  return { DB, calls };
}
void describe("Supabase-backed team workspace and chat", () => {
  void it("requires an authenticated Supabase user for team routes", async () => {
    const env = envWithFirst();
    const path = "/api/team/chat/conversations";
    const response = await handleTeamWorkspaceRoutes(new Request("https://worker.test" + path), env, { path, method: "GET", user: null });
    assert.equal(response.status, 401);
    assert.equal(env.calls.length, 0);
  });
  void it("does not allow regular accounts into internal team chat", async () => {
    const env = envWithFirst([{ role: "user" }, null, null]);
    const path = "/api/team/chat/conversations";
    const response = await handleTeamWorkspaceRoutes(new Request("https://worker.test" + path), env, { path, method: "GET", user: user("member-1") });
    assert.equal(response.status, 403);
  });
  void it("denies message reads to accounts outside the conversation", async () => {
    const env = envWithFirst([{ role: "staff_member" }, null]);
    const path = "/api/team/chat/conversations/11111111-1111-4111-8111-111111111111/messages";
    const response = await handleTeamWorkspaceRoutes(new Request("https://worker.test" + path), env, { path, method: "GET", user: user("member-1", "staff_member") });
    assert.equal(response.status, 403);
  });
  void it("does not expose removed engineering endpoints", async () => {
    const env = envWithFirst();
    const path = "/api/engineering/profile";
    const response = await handleTeamWorkspaceRoutes(new Request("https://worker.test" + path), env, { path, method: "GET", user: user("member-1") });
    assert.equal(response, null);
    assert.equal(env.calls.length, 0);
  });
});
