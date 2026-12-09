import type { Env, User } from "./types.js";
import { uuid } from "./security.js";

type JsonObject = Record<string, unknown>;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const fail = (message: string, status = 400) => json({ success: false, error: message }, status);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATEGORIES = new Set(["chat", "social", "comments", "followers", "friends", "mentions", "orders", "security", "system", "marketing", "marketplace", "financial", "growth", "admin"]);
const PREFERENCE_COLUMNS = new Set([
  "push_enabled", "email_enabled", "sms_enabled", "social_notifications_enabled",
  "comment_notifications_enabled", "follower_notifications_enabled", "friend_notifications_enabled",
  "marketing_notifications_enabled", "order_notifications_enabled", "marketplace_notifications_enabled", "financial_notifications_enabled", "growth_notifications_enabled", "admin_notifications_enabled", "chat_notifications_enabled",
  "mention_notifications_enabled", "security_notifications_enabled", "system_notifications_enabled",
]);
const PREF_SELECT = "push_enabled,email_enabled,sms_enabled,social_notifications_enabled,comment_notifications_enabled,follower_notifications_enabled,friend_notifications_enabled,marketing_notifications_enabled,order_notifications_enabled,marketplace_notifications_enabled,financial_notifications_enabled,growth_notifications_enabled,admin_notifications_enabled,chat_notifications_enabled,mention_notifications_enabled,security_notifications_enabled,system_notifications_enabled,updated_at";

async function readBody(request: Request): Promise<JsonObject | null> {
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return null;
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 16_000) return null;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 16_000) return null;
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
  } catch { return null; }
}
const str = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const validLink = (value: unknown) => {
  const link = str(value, 300);
  return link.startsWith("/") && !link.startsWith("//") && !/[\r\n]/.test(link) ? link : null;
};

async function ensurePreferences(env: Env, userId: string) {
  await env.DB.prepare(`INSERT INTO notification_preferences(
    user_id,push_enabled,email_enabled,sms_enabled,social_notifications_enabled,
    comment_notifications_enabled,follower_notifications_enabled,friend_notifications_enabled,
    marketing_notifications_enabled,order_notifications_enabled,chat_notifications_enabled,
    mention_notifications_enabled,security_notifications_enabled,system_notifications_enabled
  ) VALUES(?,true,true,false,true,true,true,true,false,true,true,true,true,true)
  ON CONFLICT(user_id) DO NOTHING`).bind(userId).run();
}

export async function handleNotificationRoutes(
  request: Request, env: Env, path: string, method: string, user: User | null,
): Promise<Response | null> {
  // Worker-to-worker event ingress. Keep this endpoint private; never accept a caller-supplied actor as proof of identity.
  if (path === "/internal/notifications/events" && method === "POST") {
    const secret = request.headers.get("X-Cenpaya-Internal") || "";
    if (!env.INTERNAL_CALL_SECRET || secret !== env.INTERNAL_CALL_SECRET) return fail("Forbidden", 403);
    const b = await readBody(request);
    if (!b) return fail("Valid JSON body required");
    const recipientId = str(b.recipient_id, 64);
    const actorId = str(b.actor_id, 64) || null;
    const type = str(b.notification_type, 64);
    const category = str(b.category, 32);
    const title = str(b.title, 160);
    const message = str(b.body, 1000);
    const entityType = str(b.entity_type, 40) || null;
    const entityId = str(b.entity_id, 128) || null;
    const link = validLink(b.link_url);
    const dedupeKey = str(b.dedupe_key, 200) || null;
    const data = b.data && typeof b.data === "object" && !Array.isArray(b.data) ? b.data : {};
    if (!UUID.test(recipientId) || (actorId && !UUID.test(actorId)) || !type || !CATEGORIES.has(category) || !title) {
      return fail("Invalid notification event");
    }
    if (JSON.stringify(data).length > 4_000) return fail("Notification metadata is too large", 413);
    await ensurePreferences(env, recipientId);
    const preferenceColumn: Record<string, string> = {
      chat: "chat_notifications_enabled", social: "social_notifications_enabled",
      comments: "comment_notifications_enabled", followers: "follower_notifications_enabled",
      friends: "friend_notifications_enabled", mentions: "mention_notifications_enabled",
      orders: "order_notifications_enabled", security: "security_notifications_enabled",
      system: "system_notifications_enabled", marketing: "marketing_notifications_enabled", marketplace: "marketplace_notifications_enabled",
      financial: "financial_notifications_enabled", growth: "growth_notifications_enabled", admin: "admin_notifications_enabled",
    };
    const pref = preferenceColumn[category];
    const allowed = await env.DB.prepare(`SELECT ${pref} AS enabled FROM notification_preferences WHERE user_id=?`)
      .bind(recipientId).first<{ enabled: number }>();
    if (allowed && !allowed.enabled) return json({ success: true, skipped: "preference_disabled" });
    const id = uuid();
    const inserted = await env.DB.prepare(`INSERT INTO notifications(
      id,recipient_id,actor_id,notification_type,entity_type,entity_id,title,body,link_url,
      category,priority,source,dedupe_key,data
    ) VALUES(?,?,?,?,?,?,?,?,?,?,'normal','worker_event',?,?)
    ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
    RETURNING id`).bind(id, recipientId, actorId, type, entityType, entityId, title, message || null, link,
      category, dedupeKey, JSON.stringify(data)).first<{ id: string }>();
    return json({ success: true, id: inserted?.id || null, duplicate: !inserted }, inserted ? 201 : 200);
  }

  if (!user) return (path.startsWith("/api/notifications") || path.startsWith("/api/push/")) ? fail("Unauthorized", 401) : null;

  if (path === "/api/notifications" && method === "GET") {
    const limit = Math.min(Math.max(Number(new URL(request.url).searchParams.get("limit") || 50), 1), 100);
    const before = str(new URL(request.url).searchParams.get("before"), 40);
    const rows = await env.DB.prepare(`SELECT id,actor_id,notification_type,entity_type,entity_id,title,body,link_url,
      category,priority,data,is_read,read_at,created_at
      FROM notifications WHERE recipient_id=? ${before ? "AND created_at < ?" : ""}
      ORDER BY created_at DESC,id DESC LIMIT ?`)
      .bind(...(before ? [user.id, before, limit] : [user.id, limit])).all();
    const unread = await env.DB.prepare("SELECT COUNT(*) AS count FROM notifications WHERE recipient_id=? AND is_read=false")
      .bind(user.id).first<{ count: number }>();
    return json({ success: true, data: rows.results, unread_count: Number(unread?.count || 0) });
  }

  if (path === "/api/notifications/unread-count" && method === "GET") {
    const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM notifications WHERE recipient_id=? AND is_read=false")
      .bind(user.id).first<{ count: number }>();
    return json({ success: true, count: Number(row?.count || 0) });
  }

  if (path === "/api/notifications/read-all" && method === "POST") {
    const result = await env.DB.prepare("UPDATE notifications SET is_read=true,read_at=now() WHERE recipient_id=? AND is_read=false")
      .bind(user.id).run();
    return json({ success: true, updated: result.meta.changes });
  }

  const mark = path.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (mark && method === "POST") {
    const result = await env.DB.prepare("UPDATE notifications SET is_read=true,read_at=now() WHERE id=? AND recipient_id=?")
      .bind(mark[1], user.id).run();
    return json({ success: true, updated: result.meta.changes });
  }

  if (path === "/api/notifications/preferences" && method === "GET") {
    await ensurePreferences(env, user.id);
    const row = await env.DB.prepare(`SELECT ${PREF_SELECT} FROM notification_preferences WHERE user_id=?`)
      .bind(user.id).first();
    return json({ success: true, data: row });
  }

  if (path === "/api/notifications/preferences" && method === "PATCH") {
    const b = await readBody(request);
    if (!b) return fail("Valid JSON body required");
    const updates = Object.entries(b).filter(([key, value]) => PREFERENCE_COLUMNS.has(key) && typeof value === "boolean");
    if (!updates.length || updates.length !== Object.keys(b).length) return fail("Only supported boolean notification preferences can be changed");
    await ensurePreferences(env, user.id);
    // Keys are whitelisted above and values are booleans, so SQL literals avoid
    // the legacy SQLite adapter's numeric boolean parameter conversion.
    const setSql = updates.map(([key, value]) => `${key}=${value ? "true" : "false"}`).join(",");
    await env.DB.prepare(`UPDATE notification_preferences SET ${setSql},updated_at=now() WHERE user_id=?`)
      .bind(user.id).run();
    const row = await env.DB.prepare(`SELECT ${PREF_SELECT} FROM notification_preferences WHERE user_id=?`)
      .bind(user.id).first();
    return json({ success: true, data: row });
  }

  if (path === "/api/push/subscriptions" && method === "POST") {
    const b = await readBody(request);
    if (!b) return fail("Valid JSON body required");
    const endpoint = str(b.endpoint, 2048);
    const p256dh = str(b.p256dh, 256);
    const authKey = str(b.auth, 256);
    let endpointUrl: URL;
    try { endpointUrl = new URL(endpoint); } catch { return fail("Invalid push endpoint"); }
    if (endpointUrl.protocol !== "https:" || !p256dh || !authKey ||
      !/^[A-Za-z0-9_-]+$/.test(p256dh) || !/^[A-Za-z0-9_-]+$/.test(authKey)) return fail("Invalid web-push subscription");
    await env.DB.prepare(`INSERT INTO notification_devices(
      id,user_id,platform,provider,push_endpoint,p256dh_key,auth_key,device_label,is_active,last_seen_at
    ) VALUES(?,?,'web','web_push',?,?,?, ?,true,now())
    ON CONFLICT(push_endpoint) WHERE push_endpoint IS NOT NULL
    DO UPDATE SET user_id=excluded.user_id,p256dh_key=excluded.p256dh_key,auth_key=excluded.auth_key,
      device_label=excluded.device_label,is_active=true,revoked_at=NULL,last_seen_at=now(),updated_at=now()`)
      .bind(uuid(), user.id, endpoint, p256dh, authKey, str(b.device_label, 80) || null).run();
    return json({ success: true }, 201);
  }

  if (path === "/api/push/subscriptions" && method === "DELETE") {
    const b = await readBody(request);
    if (!b) return fail("Valid JSON body required");
    const deviceId = str(b.device_id, 64);
    const endpoint = str(b.endpoint, 2048);
    if (!deviceId && !endpoint) return fail("A device_id or endpoint is required");
    const result = await env.DB.prepare(`UPDATE notification_devices SET is_active=false,revoked_at=now(),updated_at=now()
      WHERE user_id=? AND ${deviceId ? "id=?" : "push_endpoint=?"}`)
      .bind(user.id, deviceId || endpoint).run();
    return json({ success: true, revoked: result.meta.changes });
  }

  if (path === "/api/notifications" && method === "POST") {
    const b = await readBody(request);
    if (!b) return fail("Valid JSON body required");
    const kind = str(b.kind, 20) || "system";
    const title = str(b.title, 160);
    const message = str(b.body, 1000);
    if (kind !== "system" || !title) return fail("Invalid notification");
    const link = validLink(b.link_url);
    const id = uuid();
    await env.DB.prepare(`INSERT INTO notifications(
      id,recipient_id,actor_id,notification_type,entity_type,entity_id,title,body,link_url,category,priority,source
    ) VALUES(?,?,?,'system','system',NULL,?,?,?,'system','normal','app')`)
      .bind(id, user.id, user.id, title, message || null, link).run();
    return json({ success: true, id }, 201);
  }

  return null;
}
