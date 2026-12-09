import type { SupabaseDatabase } from "./supabase-db.js";
import type { Env, User } from "./types.js";
import { digest, uuid } from "./security.js";
import { auth, rateLimit, readUser, safeUser } from "./auth.js";
import { createSession } from "./sessions.js";

/**
 * Supabase Auth proves the browser identity. This Worker validates that access token,
 * resolves the same UUID in the Supabase profile table, and issues a short-lived API session
 * whose session record is stored in Supabase.
 */

type Identity = { exp: number; id: string; email: string | null; confirmed: boolean; meta: Record<string, unknown> };
type Resolved = { user: User } | { error: string; status: number };

const cache = new Map<string, Identity>();
const CACHE_MS = 60_000;
const SESSION_SECONDS = 900;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const fail = (error: string, status: number) => json({ success: false, error }, status);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const looksLikeJwt = (t: string) => t.length > 40 && t.length < 4096 && t.split(".").length === 3;

async function lookup(token: string, env: Env): Promise<Identity | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;
  const key = await digest(token);
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit;
  const r = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", {
    headers: { Authorization: "Bearer " + token, apikey: env.SUPABASE_ANON_KEY },
  }).catch(() => null);
  if (!r || !r.ok) { cache.delete(key); return null; }
  const u = await r.json().catch(() => null) as {
    id?: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null; user_metadata?: Record<string, unknown>;
  } | null;
  if (!u?.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(u.id)) return null;
  const entry: Identity = {
    exp: Date.now() + CACHE_MS, id: u.id.toLowerCase(), email: u.email ? u.email.toLowerCase() : null,
    confirmed: Boolean(u.email_confirmed_at || u.confirmed_at), meta: u.user_metadata || {},
  };
  if (cache.size > 500) cache.clear();
  cache.set(key, entry);
  return entry;
}

async function uniqueUsername(db: SupabaseDatabase, wanted: string): Promise<string> {
  const base = wanted.toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "").slice(0, 22) || "user";
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? base : base + Math.floor(Math.random() * 9000 + 1000);
    const taken = await db.prepare("SELECT 1 FROM users WHERE lower(username)=?").bind(candidate).first();
    if (!taken) return candidate;
  }
  return "user" + uuid().replace(/-/g, "").slice(0, 10);
}

/** Never merge accounts by email: all existing financial and RLS ownership is keyed by UUID. */
export async function resolveSupabaseUser(token: string, env: Env): Promise<Resolved> {
  if (!looksLikeJwt(token)) return { error: "unauthorized", status: 401 };
  const identity = await lookup(token, env);
  if (!identity) return { error: "unauthorized", status: 401 };
  if (!identity.confirmed) return { error: "Verify your email address before signing in", status: 403 };
  const db = env.DB;

  let user = await readUser(db, identity.id);
  if (!user) {
    if (!identity.email) return { error: "An email address is required", status: 400 };
    const sameEmail = await db.prepare("SELECT id FROM users WHERE lower(email)=? AND deleted_at IS NULL").bind(identity.email).first<{ id: string }>();
    if (sameEmail) return { error: "This email belongs to a different CenPaya profile. Contact support to link it.", status: 409 };
    const meta = identity.meta;
    const username = await uniqueUsername(db, str(meta.username, 30) || identity.email.split("@")[0]);
    const display = str(meta.display_name, 100) || str(meta.full_name, 100) || str(meta.name, 100) || username;
    const gender = ["male", "female", "other", "prefer_not_to_say"].includes(str(meta.gender, 30)) ? str(meta.gender, 30) : null;
    const dobRaw = str(meta.date_of_birth, 10);
    const dob = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dobRaw) ? dobRaw : null;
    const lang = ["en", "fr"].includes(str(meta.preferred_language, 5)) ? str(meta.preferred_language, 5) : "en";
    const now = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
    await db.prepare(
      "INSERT OR IGNORE INTO users(id,username,display_name,email,email_verified,is_email_verified,email_verified_at,gender,date_of_birth,preferred_language,terms_accepted_at) VALUES(?,?,?,?,?,?,CASE WHEN ?=1 THEN " + now + " END,?,?,?," + now + ")",
    ).bind(identity.id, username, display, identity.email, identity.confirmed, identity.confirmed, identity.confirmed ? 1 : 0, gender, dob, lang).run();
    user = await readUser(db, identity.id);
  } else if (identity.confirmed) {
    await db.prepare("UPDATE users SET email_verified=true,is_email_verified=true,email_verified_at=COALESCE(email_verified_at,now()) WHERE id=? AND (email_verified IS DISTINCT FROM true OR is_email_verified IS DISTINCT FROM true OR email_verified_at IS NULL)").bind(user.id).run();
    user = { ...user, email_verified: 1 };
  }
  if (!user) return { error: "unauthorized", status: 401 };
  if (user.banned || user.account_status !== "active") return { error: "Account is unavailable", status: 403 };
  return { user };
}

export async function handleSessionExchange(request: Request, env: Env, path: string, method: string): Promise<Response | null> {
  if (path === "/api/session/logout") {
    if (method !== "POST") return fail("Method not allowed", 405);
    const token = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
    const user = token ? await auth(request, env) : null;
    if (user && token) {
      await env.DB.prepare("UPDATE user_sessions SET status='revoked',revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE session_token_hash=? AND user_id=? AND status='active'")
        .bind(await digest(token), user.id).run();
    }
    return json({ success: true });
  }
  if (path !== "/api/session/exchange") return null;
  if (method !== "POST") return fail("Method not allowed", 405);
  const token = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
  const resolved = await resolveSupabaseUser(token, env);
  if ("error" in resolved) return fail(resolved.error, resolved.status);
  if (!await rateLimit(env, "exchange:" + resolved.user.id, 120, 900)) return fail("Too many requests", 429);
  const sessionToken = await createSession(env.DB, resolved.user.id, request, env, SESSION_SECONDS);
  return json({ success: true, token: sessionToken, expires_in: SESSION_SECONDS, user: safeUser(resolved.user) });
}
