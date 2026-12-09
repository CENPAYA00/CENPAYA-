# CenPaya API Worker

Cloudflare Worker `cenpaya-api` is the general application API and backend-for-frontend. Supabase Auth is the only identity authority, and Supabase PostgreSQL is the only application database.

## Responsibilities

- Validates Supabase Auth sessions and exchanges them for short-lived API sessions stored in Supabase.
- Profiles, social, community, marketplace, order-workflow, support, admin, staff/team workspace, search, AI assistant and AI-indicator APIs.
- Private media uploads and signed playback URLs using Cloudflare R2.
- Video queue processing, lifecycle cleanup, retention, and cache invalidation.
- Request handling only; background queue processing and maintenance are owned by `cenpaya-jobs`.
- KV for rebuildable cache; Upstash Redis where configured; Workers AI and Gemini for AI features.

General staff, support, team chat, and admin operations are handled through the Supabase-backed workspace.

## Supabase data layer

`src/supabase-db.ts` provides a typed Supabase PostgreSQL adapter. Route queries are sent through the protected `public.api_exec` and `public.api_exec_batch` RPCs using the service-role key, which remains a Cloudflare Worker secret only. The adapter translates the small number of legacy SQLite SQL expressions used by route code into PostgreSQL; it does not connect to a separate database.

## Cloudflare configuration

- Worker name: `cenpaya-api`.
- Private service bindings: `GROWTH` → `cenpaya-growth`; `FEED` → `cenpaya-feed` for campaign and sponsored-feed endpoints.
- Main entry: `src/index.ts`.
- Required bindings: KV namespace `CACHE`, private R2 bucket `MEDIA_BUCKET`, Workers AI binding `AI`.
- Required secrets: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `MEDIA_URL_SIGNING_SECRET`, `GEMINI_API_KEY`.
- Optional secrets/config: `INTERNAL_CALL_SECRET` for the private financial order-event endpoint, `SUPABASE_AI_HMAC_SECRET` for the optional Supabase AI-read integration, `VIDEO_PROCESSOR_TOKEN`, `UPSTASH_REDIS_REST_TOKEN`, and `RESEND_API_KEY` for application email delivery. Set `RESEND_FROM` as a non-secret sender variable.
- Brevo remains configured only as Supabase SMTP for Auth email. Do not configure Brevo as a second SMTP sender here.
- Tigris and Backblaze B2 credentials belong to the separate video-processor host, not this Worker: Tigris is primary; B2 is verified backup.
- Optional variables: exact `ALLOWED_ORIGINS`, `FRONTEND_URL`, `SUPABASE_AI_READ_URL`, `VIDEO_PROCESSOR_URL`, `UPSTASH_REDIS_REST_URL`, AI model settings.

Never commit secret values or expose them to the browser.

## Verification and deployment

From the API Worker root:

```sh
npm install
npm test
npm run typecheck
npm run build
```

The build command is a Wrangler dry run. It does not deploy. Cloudflare dashboard binding/secret changes and deployment are separate steps and have not been performed by this code update.
