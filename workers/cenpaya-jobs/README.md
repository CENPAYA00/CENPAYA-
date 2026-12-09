# cenpaya-jobs

**Responsibility:** Scheduled jobs, queue consumers, moderation scans, media retention and Supabase maintenance.

The current production cron remains on `api-worker` until the later Cloudflare cutover. Its maintenance routine now includes idempotent boost campaign expiry alongside the existing cache invalidation and media-deletion queue drains. The Jobs Worker contains the same maintenance capability so ownership can be transferred later without changing business logic.

Do not enable a second cron while the API Worker still owns the schedule. Supabase-native pg_cron jobs (including escrow auto-release and notification/session cleanup) remain database-owned and must not be duplicated by Cloudflare schedules.
