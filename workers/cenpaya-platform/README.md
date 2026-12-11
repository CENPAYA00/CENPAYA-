# cenpaya-platform

Private Worker for platform-wide services and background processing.

The entry point imports the existing Storage, AI, Admin, Control, Escrow, Cache, Chat delivery and Jobs modules. It keeps their implementation intact while consolidating them into one deployed Worker.

## Responsibilities

- Media upload/download, video lifecycle and video processing queues.
- AI assistant, search and listing AI indicators.
- Admin, moderation, team workspace and control-plane routing.
- Cache invalidation and media-retention maintenance.
- Notification email/push delivery queues.
- Moderation queue, listing retention, escrow reconciliation and scheduled jobs.

## Internal dependencies

- Private `FINANCIAL` Service Binding to `cenpaya-supabase`.
- Admin and Escrow handlers are called as internal modules; they are not public services.
- Social uses a private `AI_WORKER` Service Binding to this Worker.

## Required configuration

- Supabase URL, service-role key and anon key.
- Existing R2 `MEDIA_BUCKET` and media URL signing secret.
- Existing KV namespace `CACHE` if cache invalidation is enabled.
- Cloudflare Workers AI binding `AI`.
- Gemini, Supabase AI read/HMAC and AI search settings.
- Existing HTTPS video processor URL and shared token.
- VAPID and Resend credentials for notification delivery.
- `INTERNAL_CALL_SECRET` and `ESCROW_INTERNAL_SECRET`.

The scheduled handler is implemented, but its cron trigger is intentionally not enabled in Wrangler yet. First redeploy the old Jobs Worker with its cron removed; only then add the Platform cron (* * * * *) and deploy Platform. This prevents duplicate queue processing. Do not expose this Worker with a public route or workers.dev URL.
