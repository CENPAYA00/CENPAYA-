import type { Env } from "../../shared/src/types.js";
import { rateLimit } from "../../shared/src/auth.js";
import { digest, hmac } from "../../shared/src/security.js";

type Body = Record<string, unknown>;
type AuthUser = { id?: string; phone?: string | null; email?: string | null };
type SmsEligibility = {
  ok?: boolean; unlocked?: boolean; enabled?: boolean; available?: boolean; reasons?: string[];
  membership?: { ok?: boolean }; marketplace_trust_rating_badge?: { ok?: boolean };
  one_year_active?: { ok?: boolean }; [key: string]: unknown;
};
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const fail = (message: string, status = 400) => json({ success: false, error: message }, status);
const str = (value: unknown, max = 300) => typeof value === "string" ? value.trim().slice(0, max) : "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164 = /^\+[1-9]\d{7,14}$/;
const OTP_TTL_SECONDS = 300;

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
function config(env: Env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("auth_provider_not_configured");
  return { base: env.SUPABASE_URL.replace(/\/$/, ""), anon: env.SUPABASE_ANON_KEY, service: env.SUPABASE_SERVICE_ROLE_KEY };
}
async function authFetch(env: Env, path: string, init: RequestInit = {}, jwt?: string): Promise<Response> {
  const { base, anon } = config(env);
  const headers = new Headers(init.headers);
  headers.set("apikey", anon); headers.set("Content-Type", "application/json");
  if (jwt) headers.set("Authorization", "Bearer " + jwt);
  return fetch(base + path, { ...init, headers, signal: AbortSignal.timeout(15000) });
}
async function serviceFetch(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  const { base, service } = config(env);
  const headers = new Headers(init.headers);
  headers.set("apikey", service); headers.set("Authorization", "Bearer " + service); headers.set("Content-Type", "application/json");
  return fetch(base + path, { ...init, headers, signal: AbortSignal.timeout(15000) });
}
async function parse(response: Response): Promise<Record<string, unknown>> {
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
  const response = await authFetch(env, "/rest/v1/rpc/sms_unlock_status", { method: "POST", body: "{}" }, jwt);
  const payload = await parse(response);
  if (!response.ok || payload.ok !== true) throw new Error("sms_eligibility_unavailable");
  return payload as SmsEligibility;
}
async function limited(env: Env, label: string, value: string, max: number, windowSeconds: number) {
  return rateLimit(env, "auth-verification:" + label + ":" + await digest(value.toLowerCase()), max, windowSeconds);
}
async function limitedByIp(env: Env, request: Request, label: string, max: number, windowSeconds: number) {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "unknown";
  return limited(env, "ip-" + label, ip, max, windowSeconds);
}
function otpCode(): string {
  let code = "";
  while (code.length < 6) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    for (const byte of bytes) {
      if (byte > 249) continue; // Reject the six values that would bias a decimal digit.
      code += String(byte % 10);
      if (code.length === 6) break;
    }
  }
  return code;
}
async function otpHash(env: Env, userId: string, purpose: string, destination: string, code: string) {
  if (!env.OTP_PEPPER) throw new Error("otp_pepper_not_configured");
  return hmac([userId, purpose, destination.toLowerCase(), code].join(":"), env.OTP_PEPPER);
}
async function rpc(env: Env, name: string, body: Record<string, unknown>): Promise<unknown> {
  const response = await serviceFetch(env, "/rest/v1/rpc/" + name, { method: "POST", body: JSON.stringify(body) });
  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok) throw new Error("verification_storage_unavailable");
  return payload;
}
async function createChallenge(env: Env, userId: string, purpose: string, destination: string) {
  const code = otpCode();
  const hash = await otpHash(env, userId, purpose, destination, code);
  await rpc(env, "issue_auth_verification_challenge", {
    p_user_id: userId, p_purpose: purpose, p_destination: destination,
    p_code_hash: hash, p_expires_at: new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString(),
  });
  return code;
}
async function verifyChallenge(env: Env, userId: string, purpose: string, destination: string, code: string) {
  const hash = await otpHash(env, userId, purpose, destination, code);
  const result = await rpc(env, "verify_auth_verification_challenge", {
    p_user_id: userId, p_purpose: purpose, p_destination: destination, p_code_hash: hash,
  });
  return Boolean(result && typeof result === "object" && (result as Record<string, unknown>).valid === true);
}
async function findChallengeUser(env: Env, purpose: string, destination: string): Promise<string | null> {
  const result = await rpc(env, "get_auth_verification_user", { p_purpose: purpose, p_destination: destination });
  return typeof result === "string" && UUID.test(result) ? result.toLowerCase() : null;
}
async function sendEmail(env: Env, to: string, code: string, purpose: "signup" | "change" | "reset") {
  const subject = purpose === "signup" ? "Verify your CenPaya email" : purpose === "reset" ? "Reset your CenPaya password" : "Confirm your CenPaya email change";
  const heading = purpose === "reset" ? "CenPaya password reset" : "CenPaya email verification";
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto"><h2>${heading}</h2><p>Your verification code is:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p><p>This code expires in 5 minutes and can only be used once.</p><p>If you did not request this, you can ignore this email.</p></div>`;
  let lastError = "email_provider_unavailable";
  if (env.RESEND_API_KEY && env.RESEND_FROM) {
    try {
      const r = await fetch("https://api.resend.com/emails", { method:"POST", headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"}, body:JSON.stringify({from:env.RESEND_FROM,to:[to],subject,html}), signal:AbortSignal.timeout(15000) });
      if (r.ok) return "resend";
      lastError = "resend_rejected";
    } catch { lastError = "resend_unreachable"; }
  }
  if (env.BREVO_API_KEY && env.BREVO_FROM_EMAIL) {
    try {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", { method:"POST", headers:{"api-key":env.BREVO_API_KEY,"Content-Type":"application/json"}, body:JSON.stringify({sender:{name:env.BREVO_FROM_NAME || "CenPaya",email:env.BREVO_FROM_EMAIL},to:[{email:to}],subject,htmlContent:html}), signal:AbortSignal.timeout(15000) });
      if (r.ok) return "brevo";
      lastError = "brevo_rejected";
    } catch { lastError = "brevo_unreachable"; }
  }
  throw new Error(lastError);
}
const CEMAC_PREFIXES: Record<string, "CM" | "CF" | "TD" | "CG" | "GQ" | "GA"> = {
  "+237": "CM", "+236": "CF", "+235": "TD", "+242": "CG", "+240": "GQ", "+241": "GA",
};
function countryOf(phone: string): "CM" | "CF" | "TD" | "CG" | "GQ" | "GA" | null {
  for (const prefix of Object.keys(CEMAC_PREFIXES)) if (phone.startsWith(prefix)) return CEMAC_PREFIXES[prefix];
  return null;
}
async function viaSmsPro(env: Env, phone: string, message: string): Promise<boolean> {
  if (!env.SMSPRO_API_KEY || !env.SMSPRO_SENDER_ID) return false;
  try {
    const r = await fetch("https://v2.smspro.cm/api/v1/messages", { method:"POST", headers:{Authorization:"Bearer "+env.SMSPRO_API_KEY,"Content-Type":"application/json"}, body:JSON.stringify({to:phone,message,from:env.SMSPRO_SENDER_ID}), signal:AbortSignal.timeout(15000) });
    return r.status === 201 || r.status === 200;
  } catch { return false; }
}
async function viaZomloa(env: Env, phone: string, message: string): Promise<boolean> {
  if (!env.ZOMLOA_API_KEY) return false;
  try {
    const r = await fetch("https://api.sms.zomloa.app/api/v1/gateway/sms/send", { method:"POST", headers:{"X-Api-Key":env.ZOMLOA_API_KEY,"Content-Type":"application/json"}, body:JSON.stringify({senderid:env.ZOMLOA_SENDER_ID || "CENPAYA",sms:message,mobiles:phone.replace(/^\+/,"")}), signal:AbortSignal.timeout(15000) });
    const payload = await parse(r);
    return r.ok && String(payload.responsecode || "") === "200";
  } catch { return false; }
}
async function viaTermii(env: Env, phone: string, message: string): Promise<boolean> {
  if (!env.TERMII_API_KEY || !env.TERMII_SENDER_ID) return false;
  try {
    const base = (env.TERMII_BASE_URL || "https://api.ng.termii.com").replace(/\/$/, "");
    const r = await fetch(base + "/api/sms/send", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({to:phone.replace(/^\+/,""),from:env.TERMII_SENDER_ID,sms:message,type:"plain",channel:"generic",api_key:env.TERMII_API_KEY}), signal:AbortSignal.timeout(15000) });
    const payload = await parse(r);
    return r.ok && (payload.code === "ok" || typeof payload.message_id === "string");
  } catch { return false; }
}
async function viaEsmsAfrica(env: Env, phone: string, message: string): Promise<boolean> {
  if (!env.ESMS_AFRICA_API_KEY || !env.ESMS_AFRICA_SEND_URL) return false;
  try {
    const r = await fetch(env.ESMS_AFRICA_SEND_URL, { method:"POST", headers:{Authorization:"Bearer "+env.ESMS_AFRICA_API_KEY,"Content-Type":"application/json"}, body:JSON.stringify({to:phone,message,from:env.ESMS_AFRICA_SENDER_ID || "CENPAYA"}), signal:AbortSignal.timeout(15000) });
    return r.ok;
  } catch { return false; }
}
/** Cameroon: SMSPro -> Zomloa. Other CEMAC countries: Termii -> eSMS Africa. Unsupported countries are rejected. */
async function sendSms(env: Env, phone: string, code: string) {
  const country = countryOf(phone);
  if (!country) throw new Error("sms_country_not_supported");
  const message = `Your CenPaya verification code is ${code}. It expires in 5 minutes.`;
  const chain: Array<[string, (e: Env, p: string, m: string) => Promise<boolean>]> = country === "CM"
    ? [["smspro", viaSmsPro], ["zomloa", viaZomloa]]
    : [["termii", viaTermii], ["esms_africa", viaEsmsAfrica]];
  for (const [name, send] of chain) if (await send(env, phone, message)) return name;
  throw new Error("sms_provider_unavailable");
}
async function adminCreateUser(env: Env, email: string, password: string, data: Record<string, unknown>): Promise<{ user: { id: string } } | { error: string; status: number }> {
  const response = await serviceFetch(env, "/auth/v1/admin/users", {
    method: "POST", body: JSON.stringify({ email, password, email_confirm: false, user_metadata: data }),
  });
  const payload = await parse(response);
  if (!response.ok) return { error: upstreamError(payload), status: response.status };
  const user = (payload.user || payload) as AuthUser;
  return user.id && UUID.test(user.id) ? { user: { id: user.id } } : { error: "Could not create account", status: 502 };
}
async function adminUpdateUser(env: Env, userId: string, patch: Record<string, unknown>) {
  const response = await serviceFetch(env, "/auth/v1/admin/users/" + encodeURIComponent(userId), {
    method: "PUT", body: JSON.stringify(patch),
  });
  const payload = await parse(response);
  if (!response.ok) throw new Error(upstreamError(payload));
  return (payload.user || payload) as AuthUser;
}
async function updateProfileVerification(env: Env, userId: string, kind: "email" | "phone", value?: string) {
  const response = await serviceFetch(env, "/rest/v1/users?id=eq." + encodeURIComponent(userId), {
    method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(kind === "email"
      ? { email_verified:true, is_email_verified:true, email_verified_at:new Date().toISOString(), updated_at:new Date().toISOString() }
      : { phone:value, is_phone_verified:true, phone_verified_at:new Date().toISOString(), updated_at:new Date().toISOString() }),
  });
  if (response.status === 409) throw new Error("phone_already_verified");
  if (!response.ok) throw new Error("profile_verification_sync_failed");
}
export async function handleVerificationRoutes(request: Request, env: Env, path: string, method: string): Promise<Response | null> {
  if (!path.startsWith("/api/auth/verification/") && !path.startsWith("/api/auth/sms-admin/")) return null;
  if (path.startsWith("/api/auth/sms-admin/")) {
    const identity = await currentIdentity(request, env);
    if (!identity) return fail("Sign in before managing SMS settings", 401);
    if (path === "/api/auth/sms-admin/settings" && method === "GET") {
      const response = await authFetch(env, "/rest/v1/rpc/admin_get_sms_verification_enabled", { method:"POST", body:"{}" }, identity.jwt);
      const payload = await parse(response);
      if (!response.ok || payload.ok !== true) return fail(str(payload.error,160) || "Only the Owner or Super Admin can view this setting", response.ok ? 403 : response.status);
      return json({ success:true, ...payload });
    }
    if (path === "/api/auth/sms-admin/settings" && method === "POST") {
      const body = await readBody(request);
      if (!body || Object.keys(body).some(k=>k!=="enabled") || typeof body.enabled!=="boolean") return fail("A boolean enabled value is required");
      const response = await authFetch(env, "/rest/v1/rpc/admin_set_app_setting", { method:"POST", body:JSON.stringify({p_key:"sms_verification_enabled",p_value:String(body.enabled)}) }, identity.jwt);
      const payload = await parse(response);
      if (!response.ok || payload.ok !== true) return fail(str(payload.error,160) || "Only the Owner or Super Admin can change SMS settings", response.ok ? 403 : response.status);
      return json({success:true,...payload});
    }
    return fail("SMS administration route not found",404);
  }
  if (path === "/api/auth/verification/phone/eligibility") {
    if (method !== "GET") return fail("Method not allowed",405);
    const identity = await currentIdentity(request,env);
    if (!identity) return fail("Sign in before checking SMS eligibility",401);
    try { return json({success:true,...await smsEligibility(env,identity.jwt)}); }
    catch { return fail("Could not check SMS verification eligibility. Please try again.",503); }
  }
  if (method !== "POST") return fail("Method not allowed",405);
  const body = await readBody(request);
  if (!body) return fail("Valid JSON body required");
  try {
    if (path === "/api/auth/verification/email/signup") {
      const email = str(body.email,254).toLowerCase();
      const password = typeof body.password === "string" ? body.password.slice(0,128) : "";
      const data = body.data && typeof body.data==="object" && !Array.isArray(body.data) ? body.data as Record<string,unknown> : {};
      if (!EMAIL.test(email) || password.length<12) return fail("A valid email and password of at least 12 characters are required");
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      if (!await limitedByIp(env,request,"email-signup",20,3600) || !await limited(env,"email-signup",email,5,3600)) return fail("Too many signup attempts. Try again later.",429);
      const allowed: Record<string,string> = {};
      for (const key of ["username","display_name","first_name","last_name","referral_code","gender","date_of_birth","preferred_language"]) if (typeof data[key]==="string") allowed[key]=str(data[key],key==="display_name"?100:60);
      const created = await adminCreateUser(env,email,password,allowed);
      if ("error" in created) return fail(created.error,created.status);
      const code = await createChallenge(env,created.user.id,"email_signup",email);
      let deliveryPending = false;
      try { await sendEmail(env,email,code,"signup"); }
      catch { deliveryPending = true; }
      return json({success:true,user:{id:created.user.id},verification_required:true,delivery_pending:deliveryPending});
    }
    if (path === "/api/auth/verification/email/resend") {
      const email = str(body.email,254).toLowerCase();
      if (!EMAIL.test(email)) return fail("A valid email address is required");
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      if (!await limitedByIp(env,request,"email-resend",10,3600) || !await limited(env,"email-resend",email,3,3600)) return fail("Too many verification requests. Try again later.",429);
      const userId = await findChallengeUser(env,"email_signup",email);
      if (!userId) return fail("No pending email verification was found for this address",404);
      const code = await createChallenge(env,userId,"email_signup",email);
      await sendEmail(env,email,code,"signup");
      return json({success:true});
    }
    if (path === "/api/auth/verification/email/verify") {
      const email = str(body.email,254).toLowerCase(), token = str(body.token,8);
      if (!EMAIL.test(email) || !/^\d{6}$/.test(token)) return fail("A valid email and 6-digit verification code are required");
      if (!await limited(env,"email-verify",email,10,900)) return fail("Too many code attempts. Try again later.",429);
      const userId = await findChallengeUser(env,"email_signup",email);
      if (!userId || !await verifyChallenge(env,userId,"email_signup",email,token)) return fail("Invalid or expired verification code",400);
      await adminUpdateUser(env,userId,{email_confirm:true});
      await updateProfileVerification(env,userId,"email");
      return json({success:true,email_verified:true,login_required:true});
    }
    if (path === "/api/auth/verification/password/reset/send") {
      const email = str(body.email,254).toLowerCase();
      if (!EMAIL.test(email)) return fail("A valid email address is required");
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      if (!await limitedByIp(env,request,"password-reset-send",10,3600) || !await limited(env,"password-reset-send",email,3,3600)) return fail("Too many reset requests. Try again later.",429);
      const response = await serviceFetch(env,"/rest/v1/users?select=id&email=eq."+encodeURIComponent(email)+"&limit=1",{method:"GET"});
      const rows = await response.json().catch(()=>[]) as Array<{id?:string}>;
      if (response.ok && rows[0]?.id && UUID.test(rows[0].id)) {
        const userId = rows[0].id.toLowerCase();
        const code = await createChallenge(env,userId,"password_reset",email);
        try { await sendEmail(env,email,code,"reset"); } catch { /* Keep the response generic to prevent account enumeration. */ }
      }
      return json({success:true});
    }
    if (path === "/api/auth/verification/password/reset/resend") {
      const email = str(body.email,254).toLowerCase();
      if (!EMAIL.test(email)) return fail("A valid email address is required");
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      if (!await limitedByIp(env,request,"password-reset-resend",10,3600) || !await limited(env,"password-reset-resend",email,3,3600)) return fail("Too many reset requests. Try again later.",429);
      const userId = await findChallengeUser(env,"password_reset",email);
      if (userId) {
        const code = await createChallenge(env,userId,"password_reset",email);
        try { await sendEmail(env,email,code,"reset"); } catch { /* Generic response prevents account enumeration. */ }
      }
      return json({success:true});
    }
    if (path === "/api/auth/verification/password/reset/verify") {
      const email = str(body.email,254).toLowerCase(), token = str(body.token,8);
      const password = typeof body.new_password === "string" ? body.new_password : "";
      if (!EMAIL.test(email) || !/^\d{6}$/.test(token) || password.length < 12 || password.length > 128) return fail("Enter a valid email, 6-digit code, and a password of at least 12 characters");
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      if (!await limitedByIp(env,request,"password-reset-verify",30,900) || !await limited(env,"password-reset-verify",email,10,900)) return fail("Too many code attempts. Try again later.",429);
      const userId = await findChallengeUser(env,"password_reset",email);
      if (!userId || !await verifyChallenge(env,userId,"password_reset",email,token)) return fail("Invalid or expired reset code",400);
      await adminUpdateUser(env,userId,{password});
      return json({success:true,password_reset:true,login_required:true});
    }
    if (path === "/api/auth/verification/phone/send") {
      const phone = str(body.phone,20);
      if (!E164.test(phone)) return fail("Use an international phone number, for example +2376XXXXXXXX");
      const identity = await currentIdentity(request,env);
      if (!identity) return fail("Sign in before verifying a phone number",401);
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      const eligibility = await smsEligibility(env,identity.jwt);
      if (!eligibility.available) {
        if (eligibility.enabled!==true) return json({success:false,code:"sms_temporarily_disabled",error:"SMS verification is not currently enabled. Email verification remains available.",eligibility},503);
        return json({success:false,code:"sms_verification_locked",error:"SMS verification unlocks after an active paid subscription, the marketplace Trust Rating Badge, or one year of account activeness.",eligibility},403);
      }
      if (!await limitedByIp(env,request,"phone-send",10,3600) || !await limited(env,"phone-send",identity.id,3,3600)) return fail("Too many SMS verification requests. Try again later.",429);
      const code = await createChallenge(env,identity.id,"phone_change",phone);
      await sendSms(env,phone,code);
      return json({success:true,verification_required:true});
    }
    if (path === "/api/auth/verification/phone/verify") {
      const phone = str(body.phone,20), token = str(body.token,8);
      if (!E164.test(phone) || !/^\d{6}$/.test(token)) return fail("A valid phone number and 6-digit verification code are required");
      const identity = await currentIdentity(request,env);
      if (!identity) return fail("Sign in before verifying a phone number",401);
      if (!env.OTP_PEPPER) return fail("The verification engine is not configured",503);
      if (!await limitedByIp(env,request,"phone-verify",30,900) || !await limited(env,"phone-verify",identity.id,10,900)) return fail("Too many code attempts. Try again later.",429);
      if (!await verifyChallenge(env,identity.id,"phone_change",phone,token)) return fail("Invalid or expired verification code",400);
      try { await updateProfileVerification(env,identity.id,"phone",phone); }
      catch (error) {
        if (error instanceof Error && error.message === "phone_already_verified") return fail("This phone number is already verified on another account",409);
        throw error;
      }
      await adminUpdateUser(env,identity.id,{phone,phone_confirm:true});
      return json({success:true,phone_verified:true,phone});
    }
    return fail("Verification route not found",404);
  } catch (error) {
    console.error("auth_verification_failed",error instanceof Error?error.message:"unknown");
    if (error instanceof Error && error.message==="auth_provider_not_configured") return fail("Authentication provider is not configured",503);
    if (error instanceof Error && error.message==="sms_country_not_supported") return fail("SMS verification is not available for this country",400);
    return fail("Verification service temporarily unavailable",503);
  }
}
