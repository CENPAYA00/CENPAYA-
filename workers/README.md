# CenPaya backend — 15 Cloudflare Workers

The backend source has been moved into the 15 Worker folders. Shared TypeScript helpers live once in `workers/shared/src`; domain packages reference them instead of maintaining duplicate copies. The former `worker/` financial package is now `workers/cenpaya-supabase/`, retaining its deployed Cloudflare Worker name `cenpaya-supabase-worker`.

## Public entry
Only `cenpaya-gateway` is intended to be public. It uses Cloudflare Service Bindings to call private Workers and retains `cenpaya-api` as a compatibility fallback for paths not yet extracted. The gateway's Wrangler config declares bindings for all 14 backend services.

## Source ownership
- `cenpaya-auth`: Supabase session exchange.
- `cenpaya-social`: profiles, social and community handlers.
- `cenpaya-chat`: dedicated chat route facade using the established Supabase-backed chat handlers and Realtime transport.
- `cenpaya-marketplace`: marketplace and order workflow handlers.
- `cenpaya-storage`: media, video and video lifecycle handlers.
- `cenpaya-ai`: AI assistant, AI indicators and search handlers.
- `cenpaya-admin`: admin, moderation and team workspace handlers.
- `cenpaya-control`: admin/financial control-plane facade.
- `cenpaya-supabase`: existing financial Worker moved intact from `worker/`.
- `cenpaya-growth`: referrals and Boosting Engine campaign lifecycle, targeting, activation/expiration and performance reporting. Payment authorization and charging remain in Financial.
- `cenpaya-escrow`: validated product and freelance escrow request orchestration, delivery/dispute routing and protected reconciliation coordination. Financial Worker and Supabase remain the sole settlement authority.
- `cenpaya-jobs`: scheduled video, moderation, retention, cache/media queue and escrow reconciliation processing. The repository schedule is assigned here; live Cloudflare cutover remains a separate deployment step.
- `cenpaya-feed`: dedicated Feed Engine entry point, preserving organic ranking, visibility checks, engagement events and interest signals; also selects clearly labelled sponsored placements from Growth.
- `cenpaya-cache`: private KV cache interface; KV remains non-authoritative.
- `cenpaya-gateway`: public router, CORS and service binding dispatch.

## Critical constraints
Supabase remains the source of truth. KV/Redis are disposable cache only, never authoritative for wallet balances, payment confirmation or escrow ownership. R2 holds media objects and Supabase holds metadata. Tigris/Backblaze video storage integration and the 180-second video cap must be preserved by the storage migration. No production secrets, database rows, SQL migrations, fee logic or payment balances were changed by this source move.

## Deployment sequencing
Do not change public DNS/routes or deploy the gateway until all Worker secrets/bindings and Service Bindings are configured and the CI checks pass. The old `cenpaya-api` Worker remains as gateway fallback during cutover. Do not activate `cenpaya-jobs` cron while the old API Worker cron is still active, to avoid duplicate processing.
