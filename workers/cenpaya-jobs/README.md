# cenpaya-jobs

**Responsibility:** Scheduled jobs, notification email delivery and retries, moderation scans, media retention and Supabase maintenance.

The current production cron remains on `api-worker` until the later Cloudflare cutover. Its maintenance routine now includes idempotent boost campaign expiry alongside the existing cache invalidation and media-deletion queue drains. The Jobs Worker contains the same maintenance capability so ownership can be transferred later without changing business logic.

Do not enable a second cron while the API Worker still owns the schedule. Supabase-native pg_cron jobs (including escrow auto-release and notification/session cleanup) remain database-owned and must not be duplicated by Cloudflare schedules.


## Notifications

The Jobs Worker drains the private `public.notification_outbox` email channel in small batches using row locks and retry backoff. It uses the existing `RESEND_API_KEY` and `RESEND_FROM` secrets; if either is absent, email jobs remain queued without consuming retry attempts.

Push and SMS deliveries remain queued until their provider credentials and delivery adapters are configured. Do not expose device tokens, VAPID private keys, or provider credentials in the frontend or GitHub.
