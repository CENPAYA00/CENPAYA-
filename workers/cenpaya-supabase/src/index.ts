import { Env } from "./env.js";
import { authenticateSupabaseUser, IdentityError } from "./identity.js";
import { corsHeaders, jsonResponse, originAllowed } from "./http-utils.js";
import { checkDatabaseHealth, runDatabaseMaintenance } from "./database.js";
import { createPublicSupabaseClient, createPaymentWorkerClient } from "./supabase.js";
import { handleAuthenticatedApi } from "./routes.js";
import { handleAuthenticatedPaymentApi } from "./payments.js";
import { createPaymentWorkerClient } from "./supabase.js";

function secretMatches(supplied: string, expected: string): boolean {
  if (!supplied || !expected || supplied.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < supplied.length; i += 1) mismatch |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}

function configuredOrigins(env: Env): string[] {
  const values = (env.CENPAYA_ORIGINS || env.CENPAYA_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return [...new Set(values)];
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origins = configuredOrigins(env);
    const headers = corsHeaders(request, origins);

    if (!originAllowed(request, origins)) {
      return jsonResponse({ success: false, error: "origin_not_allowed" }, 403, headers);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    if (url.pathname === "/internal/escrow/reconcile") {
      if (request.method !== "POST") return jsonResponse({ success: false, error: "method_not_allowed" }, 405, headers);
      const expected = env.INTERNAL_CALL_SECRET || "";
      const supplied = request.headers.get("x-cenpaya-internal") || "";
      let mismatch = expected.length ^ supplied.length;
      for (let i = 0; i < Math.max(expected.length, supplied.length); i++) mismatch |= (expected.charCodeAt(i) || 0) ^ (supplied.charCodeAt(i) || 0);
      if (!expected || mismatch !== 0) return jsonResponse({ success: false, error: "unauthorized" }, 401, headers);
      try {
        const workerDb = await createPaymentWorkerClient(env, "00000000-0000-4000-8000-000000000001");
        const { data, error } = await workerDb.rpc("worker_run_escrow_reconciliation");
        if (error) throw error;
        return jsonResponse({ success: true, result: data }, 200, headers);
      } catch (error) {
        console.error("escrow_reconciliation_failed", error instanceof Error ? error.message : "unknown");
        return jsonResponse({ success: false, error: "escrow_reconciliation_failed" }, 503, headers);
      }
    }
    if (url.pathname === "/internal/escrow/reconcile" && request.method === "POST") {
      const supplied = request.headers.get("X-CenPaya-Escrow-Secret") || "";
      if (!secretMatches(supplied, env.ESCROW_INTERNAL_SECRET || "")) {
        return jsonResponse({ success: false, error: "unauthorized_internal_request" }, 401, headers);
      }
      try {
        const db = await createPaymentWorkerClient(env, "00000000-0000-4000-8000-000000000001");
        const { data, error } = await db.rpc("worker_run_escrow_reconciliation");
        if (error) return jsonResponse({ success: false, error: "escrow_reconciliation_failed" }, 503, headers);
        return jsonResponse({ success: true, data }, 200, headers);
      } catch {
        return jsonResponse({ success: false, error: "escrow_reconciliation_unavailable" }, 503, headers);
      }
    }
    if (url.pathname === "/healthz" && request.method === "GET") {
      return jsonResponse({ status: "ok" }, 200, headers);
    }

    if (url.pathname === "/api/v1/healthz/db" && request.method === "GET") {
      try {
        const healthy = await checkDatabaseHealth(createPublicSupabaseClient(env));
        return jsonResponse(
          { status: healthy ? "ok" : "unavailable" },
          healthy ? 200 : 503,
          headers,
        );
      } catch {
        return jsonResponse({ status: "unavailable" }, 503, headers);
      }
    }

    if (!url.pathname.startsWith("/api/")) {
      return jsonResponse({ success: false, error: "not_found" }, 404, headers);
    }

    try {
      const identity = await authenticateSupabaseUser(request, env);
      const paymentResponse = await handleAuthenticatedPaymentApi(
        request, identity.userId, identity.supabase, env, headers,
      );
      if (paymentResponse) return paymentResponse;
      return await handleAuthenticatedApi(request, identity.userId, identity.supabase, headers, env);
    } catch (error) {
      if (error instanceof IdentityError) {
        return jsonResponse({ success: false, error: error.message }, error.status, headers);
      }
      return jsonResponse({ success: false, error: "internal_error" }, 500, headers);
    }
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil((async () => {
      const report = await runDatabaseMaintenance(createPublicSupabaseClient(env));
      console.info("scheduled_supabase_database_maintenance", JSON.stringify(report));
      if (report.status !== "ok") {
        console.error("scheduled_supabase_database_maintenance_failed");
        throw new Error("scheduled_supabase_database_maintenance_failed");
      }
    })());
  },
} satisfies ExportedHandler<Env>;
