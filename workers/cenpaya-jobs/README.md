# cenpaya-jobs

**Responsibility:** Scheduled jobs, push and email notification delivery and retries, moderation scans, media retention and Supabase maintenance.

The current production cron remains on `api-worker` until the later Cloudflare cutover. Its maintenance routine now includes idempotent boost campaign expiry alongside the existing cache invalidation and media-deletion queue drains. The Jobs Worker contains the same maintenance capability so ownership can be transferred later without changing business logic.

Do not enable a second cron while the API Worker still owns the schedule. Supabase-native pg_cron jobs (including escrow auto-release and notification/session cleanup) remain database-owned and must not be duplicated by Cloudflare schedules.

## Notifications

The Jobs Worker calls the private `cenpaya-chat` delivery endpoint every minute. Chat drains the Supabase `public.notification_outbox` email and push channels in small batches with row locks, expired-lease recovery and retry backoff. Email uses Resend. Browser push uses standards-based Web Push (RFC 8291 payload encryption and VAPID ES256 authentication) and the active device subscriptions in `public.notification_devices`.

Configure `RESEND_API_KEY` and `RESEND_FROM` on `cenpaya-chat`. Configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` on `cenpaya-chat`; set the matching `VITE_VAPID_PUBLIC_KEY` at frontend build time. The public key is safe to expose to the browser. Never expose the VAPID private key, device encryption keys or provider credentials in frontend code or GitHub.

Expired subscriptions (HTTP 404/410) and permanent provider rejections are deactivated and marked dead. Temporary provider failures are retried with bounded backoff. SMS remains queued until its delivery provider and adapter are configured.
