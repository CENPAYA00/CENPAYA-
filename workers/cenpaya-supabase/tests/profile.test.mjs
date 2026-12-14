import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFinancialAdminRole } from "../.test-build/profile.js";

void describe("financial admin authorization lookup", () => {
  void it("reads only the role for the authenticated user", async () => {
    const mockSupabase = {
      from: (table) => {
        assert.equal(table, "users");
        return {
          select: (columns) => {
            assert.equal(columns, "role");
            return {
              eq: (column, value) => {
                assert.equal(column, "id");
                assert.equal(value, "user-123");
                return { maybeSingle: async () => ({ data: { role: "owner" }, error: null }) };
              },
            };
          },
        };
      },
    };
    assert.equal(await readFinancialAdminRole(mockSupabase, "user-123"), "owner");
  });

  void it("returns null when no role can be verified", async () => {
    const mockSupabase = {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    };
    assert.equal(await readFinancialAdminRole(mockSupabase, "missing-user"), null);
  });
});
