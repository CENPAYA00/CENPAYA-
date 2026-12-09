import type { Env } from "./types.js";

type QueuedEmail = {
  id: string;
  notification_id: string;
  attempts: number;
  max_attempts: number;
  payload: { to?: string; subject?: string; body?: string } | string;
};
const MAX_BATCH = 25;
const BACKOFF_SECONDS = [60, 300, 900, 3600, 21600];

async function claimEmails(env: Env): Promise<QueuedEmail[]> {
  await env.DB.prepare(`
    update notification_outbox
    set status=case when attempts>=max_attempts then 'dead' else 'queued' end,
        locked_at=null,
        last_error=coalesce(last_error,'delivery lease expired'),
        available_at=case when attempts>=max_attempts then available_at else now() end,
        updated_at=now()
    where channel='email' and status='processing' and locked_at < now()-interval '15 minutes'
  `).run();
  const result = await env.DB.prepare(`
    with candidates as (
      select id from notification_outbox
      where channel='email' and status='queued' and available_at<=now()
      order by available_at,created_at
      for update skip locked
      limit ?
    )
    update notification_outbox o
    set status='processing',locked_at=now(),attempts=o.attempts+1,updated_at=now()
    from candidates c
    where o.id=c.id
    returning o.id,o.notification_id,o.attempts,o.max_attempts,o.payload
  `).bind(MAX_BATCH).all<QueuedEmail>();
  return result.results;
}
async function sendEmail(env: Env, item: QueuedEmail): Promise<string | null> {
  let payload = item.payload;
  if (typeof payload === "string") {
    try { payload = JSON.parse(payload) as { to?: string; subject?: string; body?: string }; }
    catch { return "invalid_email_payload"; }
  }
  const to = typeof payload?.to === "string" ? payload.to : "";
  const subject = typeof payload?.subject === "string" ? payload.subject.slice(0,160) : "CenPaya notification";
  const body = typeof payload?.body === "string" ? payload.body.slice(0,4000) : "";
  if (!to || !env.RESEND_API_KEY || !env.RESEND_FROM) return "email_provider_not_configured";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.RESEND_FROM, to: [to], subject, text: body }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    return `resend_http_${response.status}:${detail.slice(0,240)}`;
  }
  const result = await response.json().catch(() => ({})) as { id?: string };
  return result.id || "sent";
}
async function settle(env: Env, item: QueuedEmail, error: string | null): Promise<void> {
  if (!error) {
    await env.DB.prepare(`update notification_outbox
      set status='sent',sent_at=now(),locked_at=null,last_error=null,updated_at=now()
      where id=? and status='processing'`).bind(item.id).run();
    return;
  }
  const dead = item.attempts >= item.max_attempts;
  const delay = BACKOFF_SECONDS[Math.min(item.attempts - 1, BACKOFF_SECONDS.length - 1)];
  await env.DB.prepare(`update notification_outbox
    set status=?,locked_at=null,last_error=?,available_at=case when ? then available_at else now()+(? * interval '1 second') end,updated_at=now()
    where id=? and status='processing'`)
    .bind(dead ? "dead" : "queued", error.slice(0,500), dead, delay, item.id).run();
}
export async function processNotificationEmailQueue(env: Env): Promise<{ claimed: number; sent: number; failed: number }> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM) return { claimed: 0, sent: 0, failed: 0 };
  const items = await claimEmails(env);
  let sent = 0, failed = 0;
  await Promise.all(items.map(async item => {
    try {
      const error = await sendEmail(env,item);
      await settle(env,item,error);
      if (error) failed++; else sent++;
    } catch (error) {
      await settle(env,item,error instanceof Error ? error.message : "email_delivery_failed");
      failed++;
    }
  }));
  return { claimed: items.length, sent, failed };
}
