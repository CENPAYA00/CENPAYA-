import type { Env } from "../../shared/src/types.js";
import { rateLimit } from "../../shared/src/auth.js";
import { digest } from "../../shared/src/security.js";

type Body = Record<string, unknown>;
type AuthUser = { id?: string; phone?: string | null; email?: string | null };
type SmsEligibility = {
  ok?: boolean;
  unlocked?: boolean;
  enabled?: boolean;
  available?: boolean;
  reasons?: string[];
  membership?: { ok?: boolean };
  marketplace_trust_rating_badge?: { ok?: boolean };
  one_year_active?: { ok?: boolean };
  [key: string]: unknown;
};
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const fail = (message: string, status = 400) => json({ success: false, error: message }, status);
const str = (value: unknown, max = 300) => typeof value === "string" ? value.trim().slice(0, max) : "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164 = /^\+[1-9]\d{7,14}$/;

async function readBody(request: Request): Promise<Body | null> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 12_000) return null;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 12_000) return null;
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Body : null;
  } catch { return null; }
}
function authConfig(env: Env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) throw new Error("auth_provider_not_configured");
  return { base: env.SUPABASE_URL.replace(/\/$/, ""), key: env.SUPABASE_ANON_KEY };
}
async function authFetch(env: Env, path: string, init: RequestInit = {}, jwt?: string): Promise<Response> {
  const { base, key } = authConfig(env);
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("Content-Type", "application/json");
  if (jwt) headers.set("Authorization", "Bearer " + jwt);
  return fetch(base + path, { ...init, headers, signal: AbortSignal.timeout(15000) });
}
async function parseUpstream(response: Response): Promise<Record<string, unknown>> {
  return await response.json().catch(() => ({})) as Record<string, unknown>;
}
function upstreamError(payload: Record<string, unknown>) {
  return str(payload.msg || payload.message || payload.error_description || payload.error, 240) || "Verification request failed";
}
async function currentIdentity(request: Request, env: Env): Promise<{ id: string; jwt: string } | null> {
  const jwt = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
  if (!jwt || jwt.length > 4096) return null;
  const response = await authFetch(env, "/auth/v1/user", { method: "GET" }, jwt).catch(() => null);
  if (!response?.ok) return null;
  const user = await response.json().catch(() => null) as AuthUser | null;
  if (!user?.id || !UUID.test(user.id)) return null;
  return { id: user.id.toLowerCase(), jwt };
}
async function smsEligibility(env: Env, jwt: string): Promise<SmsEligibility> {
  const response = await authFetch(env, "/rest/v1/rpc/sms_unlock_status", {
    method: "POST", body: "{}",
  }, jwt);
  const payload = await parseUpstream(response);
  if (!response.ok || payload.ok !== true) {
    throw new Error("sms_eligibility_unavailable");
  }
  return payload as SmsEligibility;
}
async function limited(env: Env, label: string, value: string, max: number, windowSeconds: number) {
  return rateLimit(env, "auth-verification:" + label + ":" + await digest(value.toLowerCase()), max, windowSeconds);
}

/**
 * All account verification is routed through cenpaya-auth.
 * Supabase Auth remains the credential/OTP authority; this Worker never generates or stores OTPs.
 */
export async function handleVerificationRoutes(
  request: Request, env: Env, path: string, method: string,
): Promise<Response | null> {
  if (!path.startsWith("/api/auth/verification/") && !path.startsWith("/api/auth/sms-admin/")) return null;

  if (path.startsWith("/api/auth/sms-admin/")) {
    const identity = await currentIdentity(request, env);
    if (!identity) return fail("Sign in before managing SMS settings", 401);
    if (path === "/api/auth/sms-admin/settings" && method === "GET") {
      const response = await authFetch(env, "/rest/v1/rpc/admin_get_sms_verification_enabled", { method: "POST", body: "{}" }, identity.jwt);
      const payload = await parseUpstream(response);
      if (!response.ok || payload.ok !== true) return fail(str(payload.error, 160) || "Only the Owner or Super Admin can view this setting", response.ok ? 403 : response.status);
      return json({ success: true, ...payload });
    }
    if (path === "/api/auth/sms-admin/settings" && method === "POST") {
      const body = await readBody(request);
      if (!body || Object.keys(body).some(key => key !== "enabled") || typeof body.enabled !== "boolean") return fail("A boolean enabled value is required");
      const response = await authFetch(env, "/rest/v1/rpc/admin_set_app_setting", {
        method: "POST", body: JSON.stringify({ p_key: "sms_verification_enabled", p_value: String(body.enabled) }),
      }, identity.jwt);
      const payload = await parseUpstream(response);
      if (!response.ok || payload.ok !== true) return fail(str(payload.error, 160) || "Only the Owner or Super Admin can change SMS settings", response.ok ? 403 : response.status);
      return json({ success: true, ...payload });
    }
    return fail("SMS administration route not found", 404);
  }

  // Eligibility is computed by Supabase for the signed-in user; never trust client-supplied status.
  if (path === "/api/auth/verification/phone/eligibility") {
    if (method !== "GET") return fail("Method not allowed", 405);
    const identity = await currentIdentity(request, env);
    if (!identity) return fail("Sign in before checking SMS eligibility", 401);
    try {
      const eligibility = await smsEligibility(env, identity.jwt);
      return json({ success: true, ...eligibility });
    } catch {
      return fail("Could not check SMS verification eligibility. Please try again.", 503);
    }
  }

  if (method !== "POST") return fail("Method not allowed", 405);
  const body = await readBody(request);
  if (!body) return fail("Valid JSON body required");
  try {
    if (path === "/api/auth/verification/email/signup") {
      const email = str(body.email, 254).toLowerCase();
      const password = str(body.password, 128);
      const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data as Record<string, unknown> : {};
      if (!EMAIL.test(email) || password.length < 8) return fail("A valid email and password of at least 8 characters are required");
      if (!await limited(env, "email-signup", email, 5, 3600)) return fail("Too many signup attempts. Try again later.", 429);
      const allowedData: Record<string, string> = {};
      for (const key of ["username", "display_name", "first_name", "last_name", "referral_code", "gender", "date_of_birth", "preferred_language"]) {
        if (typeof data[key] === "string") allowedData[key] = str(data[key], key === "display_name" ? 100 : 40);
      }
      const response = await authFetch(env, "/auth/v1/signup", {
        method: "POST", body: JSON.stringify({ email, password, data: allowedData }),
      });
      const payload = await parseUpstream(response);
      if (!response.ok) return fail(upstreamError(payload), response.status);
      return json({ success: true, ...payload }, response.status);
    }

    if (path === "/api/auth/verification/email/resend") {
      const email = str(body.email, 254).toLowerCase();
      if (!EMAIL.test(email)) return fail("A valid email address is required");
      if (!await limited(env, "email-resend", email, 3, 3600)) return fail("Too many verification requests. Try again later.", 429);
      const response = await authFetch(env, "/auth/v1/resend", {
        method: "POST", body: JSON.stringify({ type: "signup", email }),
      });
      const payload = await parseUpstream(response);
      if (!response.ok) return fail(upstreamError(payload), response.status);
      return json({ success: true });
    }

    if (path === "/api/auth/verification/email/verify") {
      const email = str(body.email, 254).toLowerCase();
      const token = str(body.token, 12);
      if (!EMAIL.test(email) || !/^\d{6,8}$/.test(token)) return fail("A valid email and verification code are required");
      if (!await limited(env, "email-verify", email, 10, 900)) return fail("Too many code attempts. Try again later.", 429);
      const response = await authFetch(env, "/auth/v1/verify", {
        method: "POST", body: JSON.stringify({ type: "signup", email, token }),
      });
      const payload = await parseUpstream(response);
      if (!response.ok) return fail(upstreamError(payload), response.status);
      const user = payload.user as AuthUser | undefined;
      if (user?.id && UUID.test(user.id)) {
        await env.DB.prepare("UPDATE users SET email_verified=true,is_email_verified=true,email_verified_at=COALESCE(email_verified_at,now()),updated_at=now() WHERE id=?")
          .bind(user.id).run();
      }
      return json({ success: true, ...payload });
    }

    if (path === "/api/auth/verification/phone/send") {
      const phone = str(body.phone, 20);
      if (!E164.test(phone)) return fail("Use an international phone number, for example +2376XXXXXXXX");
      const identity = await currentIdentity(request, env);
      if (!identity) return fail("Sign in before verifying a phone number", 401);

      // The database is authoritative. One of paid membership, marketplace trust badge,
      // or one year of activeness must qualify before any SMS OTP is requested.
      const eligibility = await smsEligibility(env, identity.jwt);
      if (!eligibility.available) {
        if (eligibility.enabled !== true) {
          return json({
            success: false, code: "sms_temporarily_disabled",
            error: "SMS verification is not currently enabled. Email verification remains available.",
            eligibility,
          }, 503);
        }
        return json({
          success: false, code: "sms_verification_locked",
          error: "SMS verification unlocks after an active paid subscription, the marketplace Trust Rating Badge, or one year of account activeness.",
          eligibility,
        }, 403);
      }

      if (!await limited(env, "phone-send", identity.id, 3, 3600)) return fail("Too many SMS verification requests. Try again later.", 429);
      const response = await authFetch(env, "/auth/v1/user", {
        method: "PUT", body: JSON.stringify({ phone }),
      }, identity.jwt);
      const payload = await parseUpstream(response);
      if (!response.ok) return fail(upstreamError(payload), response.status);
      return json({ success: true, verification_required: true });
    }

    if (path === "/api/auth/verification/phone/verify") {
      const phone = str(body.phone, 20);
      const token = str(body.token, 12);
      if (!E164.test(phone) || !/^\d{6,8}$/.test(token)) return fail("A valid phone number and verification code are required");
      const identity = await currentIdentity(request, env);
      if (!identity) return fail("Sign in before verifying a phone number", 401);
      if (!await limited(env, "phone-verify", identity.id, 10, 900)) return fail("Too many code attempts. Try again later.", 429);
      const response = await authFetch(env, "/auth/v1/verify", {
        method: "POST", body: JSON.stringify({ type: "phone_change", phone, token }),
      }, identity.jwt);
      const payload = await parseUpstream(response);
      if (!response.ok) return fail(upstreamError(payload), response.status);
      const user = payload.user as AuthUser | undefined;
      if (!user?.id || user.id.toLowerCase() !== identity.id || (user.phone && user.phone !== phone)) {
        return fail("Phone verification could not be matched to the signed-in account", 403);
      }
      await env.DB.prepare("UPDATE users SET phone=?,is_phone_verified=true,phone_verified_at=now(),updated_at=now() WHERE id=?")
        .bind(phone, identity.id).run();
      return json({ success: true, phone_verified: true, phone });
    }
    return fail("Verification route not found", 404);
  } catch (error) {
    console.error("auth_verification_failed", error instanceof Error ? error.message : "unknown");
    return fail(error instanceof Error && error.message === "auth_provider_not_configured" ? "Authentication provider is not configured" : "Verification service temporarily unavailable", 503);
  }
}
