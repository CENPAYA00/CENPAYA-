import type { Env } from "./types.js";

type EmailPayload = { to?: string; subject?: string; body?: string };
type PushPayload = { title?: string; body?: string; link_url?: string; url?: string; tag?: string };
type QueuedEmail = { id: string; notification_id: string; attempts: number; max_attempts: number; payload: EmailPayload | string };
type QueuedPush = {
  id: string; notification_id: string; device_id: string; attempts: number; max_attempts: number;
  payload: PushPayload | string; push_endpoint: string | null; p256dh_key: string | null; auth_key: string | null;
};
type DeliveryResult = { claimed: number; sent: number; failed: number; dead: number };
const MAX_BATCH = 25;
const BACKOFF_SECONDS = [60, 300, 900, 3600, 21600];
const encoder = new TextEncoder();
function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
function fromB64url(value: string): Uint8Array {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}
function jsonPayload<T>(payload: T | string): T | null {
  if (typeof payload !== "string") return payload;
  try { return JSON.parse(payload) as T; } catch { return null; }
}
async function hmac(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", asArrayBuffer(keyBytes), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, asArrayBuffer(data)));
}
async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const blocks: Uint8Array[] = [];
  let previous: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  for (let counter = 1, size = 0; size < length; counter++) {
    previous = await hmac(prk, concat(previous, info, new Uint8Array([counter])));
    blocks.push(previous);
    size += previous.length;
  }
  return concat(...blocks).slice(0, length);
}
async function encryptWebPush(payload: Uint8Array, p256dh: string, authSecret: string): Promise<Uint8Array> {
  const userPublic = fromB64url(p256dh);
  const auth = fromB64url(authSecret);
  if (userPublic.length !== 65 || userPublic[0] !== 4 || auth.length !== 16) throw new Error("invalid_subscription_keys");
  const userKey = await crypto.subtle.importKey("raw", asArrayBuffer(userPublic), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const serverPublic = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeral.publicKey));
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: userKey }, ephemeral.privateKey, 256));
  const authPrk = await hmac(auth, sharedSecret);
  const keyInfo = concat(encoder.encode("WebPush: info\0"), userPublic, serverPublic);
  const ikm = await hkdfExpand(authPrk, keyInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = await hkdfExpand(prk, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(prk, encoder.encode("Content-Encoding: nonce\0"), 12);
  const plaintext = concat(payload, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", asArrayBuffer(cek), { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: asArrayBuffer(nonce), tagLength: 128 }, aesKey, asArrayBuffer(plaintext)));
  const recordSize = new Uint8Array([0, 0, 16, 0]); // 4096-byte record size, network byte order.
  return concat(salt, recordSize, new Uint8Array([serverPublic.length]), serverPublic, ciphertext);
}
async function vapidToken(env: Env, endpoint: URL): Promise<string> {
  const publicKey = fromB64url(env.VAPID_PUBLIC_KEY || "");
  const privateKey = fromB64url(env.VAPID_PRIVATE_KEY || "");
  if (publicKey.length !== 65 || publicKey[0] !== 4 || privateKey.length !== 32) throw new Error("invalid_vapid_key_pair");
  const subject = env.VAPID_SUBJECT || "";
  if (!/^(mailto:|https:\/\/)/i.test(subject)) throw new Error("invalid_vapid_subject");
  const header = b64url(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const now = Math.floor(Date.now() / 1000);
  const claims = b64url(encoder.encode(JSON.stringify({ aud: endpoint.origin, exp: now + 12 * 60 * 60, sub: subject })));
  const signingInput = encoder.encode(header + "." + claims);
  const jwk = {
    kty: "EC", crv: "P-256", x: b64url(publicKey.slice(1, 33)), y: b64url(publicKey.slice(33, 65)),
    d: b64url(privateKey), ext: true,
  };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, asArrayBuffer(signingInput)));
  if (signature.length !== 64) throw new Error("unexpected_es256_signature");
  return header + "." + claims + "." + b64url(signature);
}
function isAllowedPushEndpoint(endpoint: URL): boolean {
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || (endpoint.port && endpoint.port !== "443")) return false;
  const host = endpoint.hostname.toLowerCase();
  return host === "fcm.googleapis.com" || host.endsWith(".push.services.mozilla.com") ||
    host === "push.services.mozilla.com" || host.endsWith(".notify.windows.com") ||
    host === "web.push.apple.com" || host.endsWith(".push.apple.com");
}
async function sendPush(env: Env, item: QueuedPush): Promise<{ error: string | null; permanent: boolean }> {
  const payload = jsonPayload<PushPayload>(item.payload);
  if (!payload || !item.push_endpoint || !item.p256dh_key || !item.auth_key) return { error: "invalid_push_payload_or_subscription", permanent: true };
  let endpoint: URL;
  try { endpoint = new URL(item.push_endpoint); } catch { return { error: "invalid_push_endpoint", permanent: true }; }
  if (!isAllowedPushEndpoint(endpoint)) return { error: "unsupported_push_endpoint", permanent: true };
  const notification = {
    title: typeof payload.title === "string" ? payload.title.slice(0, 160) : "CenPaya",
    body: typeof payload.body === "string" ? payload.body.slice(0, 1000) : "",
    link_url: typeof (payload.link_url || payload.url) === "string" && String(payload.link_url || payload.url).startsWith("/") &&
      !String(payload.link_url || payload.url).startsWith("//") ? String(payload.link_url || payload.url) : "/",
    tag: typeof payload.tag === "string" ? payload.tag.slice(0, 100) : item.notification_id,
  };
  const body = await encryptWebPush(encoder.encode(JSON.stringify(notification)), item.p256dh_key, item.auth_key);
  const token = await vapidToken(env, endpoint);
  const response = await fetch(endpoint.toString(), {
    method: "POST",
    headers: {
      Authorization: `vapid t=${token}, k=${env.VAPID_PUBLIC_KEY}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "2419200",
      Urgency: "normal",
    },
    body: asArrayBuffer(body),
    signal: AbortSignal.timeout(12000),
  });
  if (response.ok) return { error: null, permanent: false };
  const detail = (await response.text().catch(() => "")).slice(0, 180);
  const status = response.status;
  return {
    error: `push_http_${status}${detail ? ":" + detail : ""}`,
    permanent: status === 404 || status === 410 || (status >= 400 && status < 500 && ![408, 425, 429].includes(status)),
  };
}
async function claimEmails(env: Env): Promise<QueuedEmail[]> {
  await env.DB.prepare(`
    update notification_outbox set status=case when attempts>=max_attempts then 'dead' else 'queued' end,
      locked_at=null,last_error=coalesce(last_error,'delivery lease expired'),
      available_at=case when attempts>=max_attempts then available_at else now() end,updated_at=now()
    where channel='email' and status='processing' and locked_at < now()-interval '15 minutes'
  `).run();
  const result = await env.DB.prepare(`
    with candidates as (
      select id from notification_outbox where channel='email' and status='queued' and available_at<=now()
      order by available_at,created_at for update skip locked limit ?
    )
    update notification_outbox o set status='processing',locked_at=now(),attempts=o.attempts+1,updated_at=now()
    from candidates c where o.id=c.id returning o.id,o.notification_id,o.attempts,o.max_attempts,o.payload
  `).bind(MAX_BATCH).all<QueuedEmail>();
  return result.results;
}
async function claimPushes(env: Env): Promise<QueuedPush[]> {
  await env.DB.prepare(`
    update notification_outbox set status=case when attempts>=max_attempts then 'dead' else 'queued' end,
      locked_at=null,last_error=coalesce(last_error,'delivery lease expired'),
      available_at=case when attempts>=max_attempts then available_at else now() end,updated_at=now()
    where channel='push' and status='processing' and locked_at < now()-interval '15 minutes'
  `).run();
  const result = await env.DB.prepare(`
    with candidates as (
      select id,device_id from notification_outbox where channel='push' and status='queued' and available_at<=now()
      order by available_at,created_at for update skip locked limit ?
    )
    update notification_outbox o set status='processing',locked_at=now(),attempts=o.attempts+1,updated_at=now()
    from candidates c left join notification_devices d on d.id=c.device_id
    where o.id=c.id
    returning o.id,o.notification_id,o.device_id,o.attempts,o.max_attempts,o.payload,
      d.push_endpoint,d.p256dh_key,d.auth_key
  `).bind(MAX_BATCH).all<QueuedPush>();
  return result.results;
}
async function settle(env: Env, item: { id: string; attempts: number; max_attempts: number }, error: string | null, permanent = false): Promise<void> {
  if (!error) {
    await env.DB.prepare("update notification_outbox set status='sent',sent_at=now(),locked_at=null,last_error=null,updated_at=now() where id=? and status='processing'").bind(item.id).run();
    return;
  }
  const dead = permanent || item.attempts >= item.max_attempts;
  const delay = BACKOFF_SECONDS[Math.min(item.attempts - 1, BACKOFF_SECONDS.length - 1)];
  await env.DB.prepare(`
    update notification_outbox set status=?,locked_at=null,last_error=?,
      available_at=case when ? then available_at else now()+(? * interval '1 second') end,updated_at=now()
    where id=? and status='processing'
  `).bind(dead ? "dead" : "queued", error.slice(0, 500), dead, delay, item.id).run();
}
export async function processNotificationEmailQueue(env: Env): Promise<DeliveryResult> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM) return { claimed: 0, sent: 0, failed: 0, dead: 0 };
  const items = await claimEmails(env);
  let sent = 0, failed = 0, dead = 0;
  await Promise.all(items.map(async item => {
    try {
      const payload = jsonPayload<EmailPayload>(item.payload);
      let error: string | null;
      if (!payload) error = "invalid_email_payload";
      else if (!payload.to || !env.RESEND_API_KEY || !env.RESEND_FROM) error = "email_provider_not_configured";
      else {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: env.RESEND_FROM, to: [payload.to], subject: (payload.subject || "CenPaya notification").slice(0, 160), text: (payload.body || "").slice(0, 4000) }),
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) error = `resend_http_${response.status}:${(await response.text().catch(() => "")).slice(0, 180)}`;
        else error = null;
      }
      const permanent = Boolean(error && (error.startsWith("invalid_email_payload") || error.startsWith("resend_http_4") && !/resend_http_(408|425|429)/.test(error)));
      await settle(env, item, error, permanent);
      if (error) { failed++; if (permanent || item.attempts >= item.max_attempts) dead++; } else sent++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "email_delivery_failed";
      await settle(env, item, message);
      failed++;
      if (item.attempts >= item.max_attempts) dead++;
    }
  }));
  return { claimed: items.length, sent, failed, dead };
}
export async function processNotificationPushQueue(env: Env): Promise<DeliveryResult> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return { claimed: 0, sent: 0, failed: 0, dead: 0 };
  const items = await claimPushes(env);
  let sent = 0, failed = 0, dead = 0;
  await Promise.all(items.map(async item => {
    try {
      const result = await sendPush(env, item);
      if (result.permanent && item.device_id) {
        await env.DB.prepare("update notification_devices set is_active=false,revoked_at=now(),updated_at=now() where id=?").bind(item.device_id).run();
      }
      await settle(env, item, result.error, result.permanent);
      if (result.error) { failed++; if (result.permanent || item.attempts >= item.max_attempts) dead++; } else sent++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "push_delivery_failed";
      await settle(env, item, message);
      failed++;
      if (item.attempts >= item.max_attempts) dead++;
    }
  }));
  return { claimed: items.length, sent, failed, dead };
}
