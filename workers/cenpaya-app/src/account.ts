import type { Env, User } from "../../shared/src/types.js";

type RouteContext = { url: URL; path: string; method: string; user: User | null };
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const fail = (message: string, status = 400) => json({ success: false, error: message }, status);
const str = (v: unknown, max = 500) => typeof v === "string" ? v.trim().slice(0, max) : "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function body(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 32_000) return null;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 32_000) return null;
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}

export async function handleAccountRoutes(request: Request, env: Env, context: RouteContext): Promise<Response | null> {
  const { url, path, method, user } = context;
  if (path === "/api/me/blocked-users" && method === "POST") {
    if (!user) return fail("Unauthorized", 401);
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const blockedId = str(b.user_id, 64);
    if (!UUID.test(blockedId) || blockedId === user.id) return fail("Invalid user id");
    const target = await env.DB.prepare("SELECT id FROM users WHERE id=? AND deleted_at IS NULL").bind(blockedId).first();
    if (!target) return fail("User not found", 404);
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO user_blocks(blocker_id,blocked_id,reason) VALUES(?,?,?)").bind(user.id, blockedId, str(b.reason, 500) || null),
      env.DB.prepare("DELETE FROM user_follows WHERE (follower_id=? AND following_id=?) OR (follower_id=? AND following_id=?)").bind(user.id, blockedId, blockedId, user.id),
      env.DB.prepare("DELETE FROM friendships WHERE (user_a_id=? AND user_b_id=?) OR (user_a_id=? AND user_b_id=?)").bind(...[user.id, blockedId].sort(), ...[user.id, blockedId].sort()),
      env.DB.prepare("UPDATE friend_requests SET status='cancelled',responded_at=" + NOW + ",updated_at=" + NOW + " WHERE status='pending' AND ((requester_id=? AND recipient_id=?) OR (requester_id=? AND recipient_id=?))").bind(user.id, blockedId, blockedId, user.id)
    ]);
    return json({ success: true });
  }
  if (path === "/api/me/blocked-users" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,u.avatar_url,b.created_at FROM user_blocks b JOIN users u ON u.id=b.blocked_id WHERE b.blocker_id=? ORDER BY b.created_at DESC LIMIT 100`).bind(user.id).all();
    return json({ success: true, data: rows.results });
  }
  const unblock = path.match(/^\/api\/me\/blocked-users\/([^/]+)$/);
  if (unblock && method === "DELETE") {
    if (!user) return fail("Unauthorized", 401);
    const id = decodeURIComponent(unblock[1]);
    await env.DB.prepare("DELETE FROM user_blocks WHERE blocker_id=? AND blocked_id=?").bind(user.id, id).run();
    return json({ success: true });
  }

  if (path === "/api/me/privacy" && (method === "GET" || method === "PATCH")) {
    if (!user) return fail("Unauthorized", 401);
    if (method === "GET") {
      const row = await env.DB.prepare("SELECT profile_visibility,allow_tagging,tagging_visibility FROM user_privacy_settings WHERE user_id=?").bind(user.id).first<{ profile_visibility: string; allow_tagging: number; tagging_visibility: string }>();
      const userRow = await env.DB.prepare("SELECT profile_visibility FROM users WHERE id=?").bind(user.id).first<{ profile_visibility: string }>();
      const storedVisibility = row?.profile_visibility || userRow?.profile_visibility || "public";
      return json({ success: true, data: {
        profile_visibility: storedVisibility === "private" ? "nobody" : storedVisibility,
        allow_tagging: row?.tagging_visibility || (row?.allow_tagging === 0 ? "nobody" : "everyone")
      } });
    }
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const requestedVisibility = str(b.profile_visibility, 20) || "public";
    const visibility = requestedVisibility === "nobody" ? "private" : requestedVisibility;
    if (!["public", "followers", "private"].includes(visibility)) return fail("Invalid profile visibility");
    const tagging = str(b.allow_tagging, 20) || "everyone";
    if (!["everyone", "friends", "nobody"].includes(tagging)) return fail("Invalid tagging preference");
    await env.DB.prepare("INSERT INTO user_privacy_settings(user_id,profile_visibility,allow_tagging,tagging_visibility) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET profile_visibility=excluded.profile_visibility,allow_tagging=excluded.allow_tagging,tagging_visibility=excluded.tagging_visibility,updated_at=" + NOW)
      .bind(user.id, visibility, tagging === "nobody" ? 0 : 1, tagging).run();
    return json({ success: true });
  }

  if (path === "/api/me/tagging-settings" && (method === "GET" || method === "PATCH")) {
    if (!user) return fail("Unauthorized", 401);
    if (method === "GET") {
      const row = await env.DB.prepare("SELECT tagging_audience,mentioning_visibility FROM user_privacy_settings WHERE user_id=?").bind(user.id).first<{ tagging_audience: string; mentioning_visibility: string }>();
      const audience = row?.tagging_audience || "everyone";
      const mentions = row?.mentioning_visibility || "everyone";
      return json({ success: true, data: { allow_tagging: audience === "following" ? "followers" : audience, allow_mentioning: mentions === "following" ? "followers" : mentions } });
    }
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const current = await env.DB.prepare("SELECT tagging_audience,mentioning_visibility FROM user_privacy_settings WHERE user_id=?").bind(user.id).first<{ tagging_audience: string; mentioning_visibility: string }>();
    const tagging = str(b.allow_tagging, 20) || (current?.tagging_audience === "following" ? "followers" : current?.tagging_audience) || "everyone";
    const mentioning = str(b.allow_mentioning, 20) || (current?.mentioning_visibility === "following" ? "followers" : current?.mentioning_visibility) || "everyone";
    const valid = ["everyone", "followers", "nobody"];
    if (!valid.includes(tagging) || !valid.includes(mentioning)) return fail("Invalid tagging or mentioning preference");
    const storedTagging = tagging === "followers" ? "following" : tagging;
    const storedMentioning = mentioning === "followers" ? "following" : mentioning;
    await env.DB.prepare("INSERT INTO user_privacy_settings(user_id,tagging_audience,mentioning_visibility) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET tagging_audience=excluded.tagging_audience,mentioning_visibility=excluded.mentioning_visibility,updated_at=" + NOW)
      .bind(user.id, storedTagging, storedMentioning).run();
    return json({ success: true });
  }

  if (path === "/api/me/notification-preferences" && (method === "GET" || method === "PATCH")) {
    if (!user) return fail("Unauthorized", 401);
    const read = async () => {
      const row = await env.DB.prepare("SELECT push_enabled,email_enabled,social_notifications_enabled,comment_notifications_enabled,follower_notifications_enabled,sms_enabled,order_notifications_enabled FROM notification_preferences WHERE user_id=?").bind(user.id).first<Record<string, number>>();
      return { push: !!(row?.push_enabled ?? 1), email: !!(row?.email_enabled ?? 1), sms: !!(row?.sms_enabled ?? 1), follows: !!(row?.follower_notifications_enabled ?? 1), comments: !!(row?.comment_notifications_enabled ?? 1), orders: !!(row?.order_notifications_enabled ?? 1) };
    };
    if (method === "GET") return json({ success: true, data: await read() });
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const current = await read();
    const val = (key: string) => typeof b[key] === "boolean" ? (b[key] ? 1 : 0) : (current as Record<string, boolean>)[key] ? 1 : 0;
    await env.DB.prepare("INSERT INTO notification_preferences(user_id,push_enabled,email_enabled,comment_notifications_enabled,follower_notifications_enabled,sms_enabled,order_notifications_enabled) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET push_enabled=excluded.push_enabled,email_enabled=excluded.email_enabled,comment_notifications_enabled=excluded.comment_notifications_enabled,follower_notifications_enabled=excluded.follower_notifications_enabled,sms_enabled=excluded.sms_enabled,order_notifications_enabled=excluded.order_notifications_enabled,updated_at=" + NOW)
      .bind(user.id, val("push"), val("email"), val("comments"), val("follows"), val("sms"), val("orders")).run();
    return json({ success: true });
  }

  if (path === "/api/me/profile-details-visibility" && (method === "GET" || method === "PATCH")) {
    if (!user) return fail("Unauthorized", 401);
    const defaults = { bio: "public", phone: "followers", email: "private", joined: "public", occupation: "public", location: "followers" };
    if (method === "GET") {
      const row = await env.DB.prepare("SELECT bio,phone,email,joined,occupation,location FROM user_profile_details_visibility WHERE user_id=?").bind(user.id).first<Record<string, string>>();
      return json({ success: true, data: { ...defaults, ...(row || {}) } });
    }
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const allowed = ["bio", "phone", "email", "joined", "occupation", "location"] as const;
    const current = await env.DB.prepare("SELECT bio,phone,email,joined,occupation,location FROM user_profile_details_visibility WHERE user_id=?").bind(user.id).first<Record<string, string>>();
    const next: Record<string, string> = { ...defaults, ...(current || {}) };
    for (const key of allowed) {
      if (b[key] === undefined) continue;
      if (!["public", "followers", "private"].includes(String(b[key]))) return fail("Invalid profile detail visibility");
      next[key] = String(b[key]);
    }
    await env.DB.prepare("INSERT INTO user_profile_details_visibility(user_id,bio,phone,email,joined,occupation,location) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET bio=excluded.bio,phone=excluded.phone,email=excluded.email,joined=excluded.joined,occupation=excluded.occupation,location=excluded.location,updated_at=" + NOW)
      .bind(user.id, next.bio, next.phone, next.email, next.joined, next.occupation, next.location).run();
    return json({ success: true });
  }

  if (path === "/api/me/following" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,u.avatar_url,u.is_premium,f.created_at AS followed_at,1 AS is_followed_by_me
      FROM user_follows f JOIN users u ON u.id=f.following_id
      WHERE f.follower_id=? AND u.account_status='active' AND u.banned=0 AND u.deleted_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=? AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=?))
      ORDER BY f.created_at DESC LIMIT 200`).bind(user.id, user.id, user.id).all();
    return json({ success: true, data: rows.results });
  }

  if (path === "/api/me/personal-details" && method === "GET") {
    if (!user) return fail("Unauthorized", 401);
    const row = await env.DB.prepare("SELECT id,username,display_name,email,phone,(COALESCE(email_verified,false) OR COALESCE(is_email_verified,false)) AS email_verified,is_phone_verified AS phone_verified,bio,date_of_birth,country_iso AS country_code,location_region,location_city,occupation,is_premium,profile_visibility FROM users WHERE id=? AND deleted_at IS NULL").bind(user.id).first<Record<string, unknown>>();
    return json({ success: true, data: row ? { ...row, country_iso: row.country_code, region: row.location_region, city: row.location_city, is_email_verified: !!row.email_verified, is_phone_verified: !!row.phone_verified } : null });
  }
  if (path === "/api/me/personal-details" && method === "PATCH") {
    if (!user) return fail("Unauthorized", 401);
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const allowed = ["username", "phone", "bio", "date_of_birth", "country_code", "location_region", "location_city", "occupation"];
    const fields = allowed.filter(k => Object.prototype.hasOwnProperty.call(b, k));
    if (!fields.length) return fail("No supported personal details supplied");
    const columnMap: Record<string, string> = { country_code: "country_iso" };
    const values: unknown[] = [];
    const assignments = fields.map(k => {
      const v = b[k];
      if (v !== null && typeof v !== "string") return "";
      const value = typeof v === "string" ? v.trim() : null;
      if (k === "username") {
        const normalized = str(value, 30).toLowerCase();
        if (!/^[a-z0-9_]{3,30}$/.test(normalized)) return "";
        values.push(normalized); return "username=?";
      }
      if (k === "date_of_birth" && value !== null && !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return "";
      if (k === "phone" && value !== null && value.length < 7) return "";
      if (k === "country_code" && value !== null && !/^[A-Za-z]{2}$/.test(value)) return "";
      values.push(value === null ? null : value.slice(0, k === "bio" ? 2000 : 255));
      return (columnMap[k] || k) + "=?";
    });
    if (assignments.some(x => !x)) return fail("Invalid personal detail value");
    if (b.username !== undefined) {
      const taken = await env.DB.prepare("SELECT 1 FROM users WHERE lower(username)=? AND id<>?").bind(str(b.username, 30).toLowerCase(), user.id).first();
      if (taken) return fail("Username is already taken", 409);
    }
    values.push(user.id);
    await env.DB.prepare("UPDATE users SET " + assignments.join(",") + (fields.includes("phone") ? ",is_phone_verified=false,phone_verified_at=NULL" : "") + ",updated_at=" + NOW + " WHERE id=?").bind(...values).run();
    return json({ success: true });
  }

  if (path === "/api/legal" && method === "GET") {
    const rows = await env.DB.prepare(`SELECT d.id,d.slug,d.title,d.created_at,
      (SELECT v.version FROM legal_document_versions v WHERE v.document_id=d.id ORDER BY COALESCE(v.published_at,v.created_at) DESC LIMIT 1) AS latest_version
      FROM legal_documents d WHERE EXISTS(SELECT 1 FROM legal_document_versions v WHERE v.document_id=d.id)
      ORDER BY d.title`).all();
    return json({ success: true, data: rows.results.map((row: any) => ({ ...row, required: true })) });
  }
  const legalDocument = path.match(/^\/api\/legal\/([^/]+)$/);
  if (legalDocument && method === "GET") {
    const slug = decodeURIComponent(legalDocument[1]).toLowerCase();
    const document = await env.DB.prepare("SELECT id,slug,title,created_at FROM legal_documents WHERE slug=?").bind(slug).first<Record<string, unknown>>();
    if (!document) return fail("Legal document not found", 404);
    const requestedLanguage = str(url.searchParams.get("lang"), 5).toLowerCase();
    const language = ["en", "fr"].includes(requestedLanguage) ? requestedLanguage : "en";
    let version = await env.DB.prepare("SELECT id,version,language,content,published_at,created_at FROM legal_document_versions WHERE document_id=? AND language=? ORDER BY COALESCE(published_at,created_at) DESC LIMIT 1").bind(document.id, language).first<Record<string, unknown>>();
    if (!version && language !== "en") version = await env.DB.prepare("SELECT id,version,language,content,published_at,created_at FROM legal_document_versions WHERE document_id=? AND language='en' ORDER BY COALESCE(published_at,created_at) DESC LIMIT 1").bind(document.id).first<Record<string, unknown>>();
    if (!version) return fail("Legal document version not found", 404);
    return json({ success: true, data: { document: { ...document, description: null }, version: { ...version, version_label: version.version, effective_from: version.published_at || version.created_at, body_markdown: version.content } } });
  }
  const legalAcceptance = path.match(/^\/api\/legal\/([^/]+)\/accept$/);
  if (legalAcceptance && method === "POST") {
    if (!user) return fail("Unauthorized", 401);
    const b = await body(request); if (!b) return fail("Valid JSON body required");
    const document = await env.DB.prepare("SELECT id FROM legal_documents WHERE slug=?").bind(decodeURIComponent(legalAcceptance[1]).toLowerCase()).first<{ id: string }>();
    const versionId = str(b.version_id, 64);
    if (!document || !UUID.test(versionId)) return fail("Legal document or version not found", 404);
    const version = await env.DB.prepare("SELECT id FROM legal_document_versions WHERE id=? AND document_id=?").bind(versionId, document.id).first();
    if (!version) return fail("Legal document version not found", 404);
    await env.DB.prepare("INSERT OR IGNORE INTO user_legal_acceptances(user_id,version_id) VALUES(?,?)").bind(user.id, versionId).run();
    return json({ success: true });
  }

  if (path === "/api/me/deactivate" && method === "POST") {
    if (!user) return fail("Unauthorized", 401);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET account_status='deactivated',signed_out_at=" + NOW + ",updated_at=" + NOW + " WHERE id=?").bind(user.id),
      env.DB.prepare("UPDATE user_sessions SET status='revoked',revoked_at=" + NOW + " WHERE user_id=? AND status='active'").bind(user.id),
      env.DB.prepare("UPDATE notification_devices SET is_active=0,revoked_at=" + NOW + ",updated_at=" + NOW + " WHERE user_id=? AND is_active=1").bind(user.id)
    ]);
    return json({ success: true });
  }
  if (path === "/api/me" && method === "DELETE") {
    if (!user) return fail("Unauthorized", 401);
    const b = await body(request); if (!b || b.confirmation !== "DELETE") return fail("Explicit DELETE confirmation is required");
    await env.DB.batch([
      env.DB.prepare("UPDATE posts SET status='removed',deleted_at=" + NOW + " WHERE author_id=? AND deleted_at IS NULL").bind(user.id),
      env.DB.prepare("UPDATE marketplace_listings SET status='removed',deleted_at=" + NOW + " WHERE seller_id=? AND deleted_at IS NULL").bind(user.id),
      env.DB.prepare("UPDATE chat_thread_members SET left_at=" + NOW + " WHERE user_id=? AND left_at IS NULL").bind(user.id),
      env.DB.prepare("UPDATE user_sessions SET status='revoked',revoked_at=" + NOW + " WHERE user_id=? AND status='active'").bind(user.id),
      env.DB.prepare("UPDATE notification_devices SET is_active=0,revoked_at=" + NOW + ",updated_at=" + NOW + " WHERE user_id=? AND is_active=1").bind(user.id),
      env.DB.prepare("DELETE FROM user_follows WHERE follower_id=? OR following_id=?").bind(user.id, user.id),
      env.DB.prepare("DELETE FROM friendships WHERE user_a_id=? OR user_b_id=?").bind(user.id, user.id),
      env.DB.prepare("UPDATE friend_requests SET status='cancelled',responded_at=" + NOW + ",updated_at=" + NOW + " WHERE (requester_id=? OR recipient_id=?) AND status='pending'").bind(user.id, user.id),
      env.DB.prepare("UPDATE users SET account_status='deactivated',deleted_at=" + NOW + ",username=NULL,email=NULL,phone=NULL,email_verified=0,email_verified_at=NULL,phone_verified=0,phone_verified_at=NULL,display_name='Deleted account',avatar_url=NULL,cover_url=NULL,bio=NULL,location_city=NULL,location_region=NULL,occupation=NULL,date_of_birth=NULL,profile_visibility='private',auth_subject=NULL,signed_out_at=" + NOW + ",updated_at=" + NOW + " WHERE id=?").bind(user.id)
    ]);
    return json({ success: true });
  }

  return null;
}
