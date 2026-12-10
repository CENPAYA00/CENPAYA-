# CenPaya backend — 15 Cloudflare Workers

The backend source is maintained in the 15 Worker folders. Shared TypeScript helpers live once in `workers/shared/src`; domain packages reference them instead of maintaining duplicate copies. The former `worker/` financial package is now `workers/cenpaya-supabase/`, retaining its deployed Cloudflare Worker name `cenpaya-supabase-worker`.

## Public entry
Only `cenpaya-gateway` is intended to be public. It uses Cloudflare Service Bindings to call private Workers and retains the deployed `cenpaya-api` only as an optional, logged fallback (`LEGACY_FALLBACK=off` disables it). The full route map is in `docs/ROUTES.md`; required bindings/secrets are in `docs/CLOUDFLARE-BINDINGS.md`. The gateway's Wrangler config declares bindings for all 14 backend services.

## Source ownership
- `cenpaya-auth`: Supabase session exchange, email OTP, password-reset OTP and SMS verification (Cameroon: SMSPro then Zomloa; other CEMAC countries: Termii then eSMS Africa).
- `cenpaya-social`: profiles, social and community handlers.
- `cenpaya-chat`: chat handlers (Supabase schema + Realtime transport) plus the notification center, push subscriptions and the private email-delivery endpoint.
- `cenpaya-marketplace`: marketplace and order workflow handlers.
- `cenpaya-storage`: media, video and video lifecycle handlers.
- `cenpaya-ai`: AI assistant, AI indicators and search handlers.
- `cenpaya-admin`: admin, moderation and team workspace handlers.
- `cenpaya-control`: admin/financial control-plane facade.
- `cenpaya-supabase`: existing financial Worker moved intact from `worker/`.
- `cenpaya-growth`: referrals and Boosting Engine campaign lifecycle, targeting, activation/expiration and performance reporting. Payment authorization and charging remain in Financial.
- `cenpaya-escrow`: validated product and freelance escrow request orchestration, delivery/dispute routing and protected reconciliation coordination. Financial Worker and Supabase remain the sole settlement authority.
- `cenpaya-jobs`: scheduled video, moderation, retention, cache/media queue, escrow reconciliation and notification delivery processing. The repository schedule is assigned here; live Cloudflare cutover remains a separate deployment step.
- `cenpaya-feed`: dedicated Feed Engine entry point, preserving organic ranking, visibility checks, engagement events and interest signals; also selects clearly labelled sponsored placements from Growth.
- `cenpaya-cache`: private KV cache interface; KV remains non-authoritative.
- `cenpaya-gateway`: public router, CORS and service binding dispatch.

## Critical constraints
Supabase remains the source of truth. KV/Redis are disposable cache only, never authoritative for wallet balances, payment confirmation or escrow ownership. R2 holds media objects and Supabase holds metadata. Tigris/Backblaze video storage integration and the 180-second video cap must be preserved by the storage migration. No production secrets, database rows, SQL migrations, fee logic or payment balances were changed by this source update.

## Deployment sequencing
Do not change public DNS/routes or deploy the gateway until all Worker secrets/bindings and Service Bindings are configured and the CI checks pass. The deployed `cenpaya-api` remains as gateway fallback during cutover. Do not activate the `cenpaya-jobs` cron while the old API Worker cron is still active, to avoid duplicate processing.

## Legacy source retirement
The `api-worker/` source directory has already been removed from `main`. Run `node scripts/check-duplicates.mjs --report` to confirm no legacy duplicate source directory remains. Keep the deployed `cenpaya-api` service and gateway `API_CORE` binding only until production logs show zero `gateway_legacy_fallback` entries for several days; then set `LEGACY_FALLBACK=off` and plan Cloudflare-side retirement separately.
