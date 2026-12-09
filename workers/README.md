# CenPaya backend — 15 Cloudflare Workers

The backend source has been moved into the 15 Worker folders. Shared TypeScript helpers live once in `workers/shared/src`; domain packages reference them instead of maintaining duplicate copies. The former `worker/` financial package is now `workers/cenpaya-supabase/`, retaining its deployed Cloudflare Worker name `cenpaya-supabase-worker`.

## Public entry
Only `cenpaya-gateway` is intended to be public. It uses Cloudflare Service Bindings to call private Workers and retains `cenpaya-api` as a compatibility fallback for paths not yet extracted. The gateway's Wrangler config declares bindings for all 14 backend services.

## Source ownership
- `cenpaya-auth`: Supabase session exchange.
- `cenpaya-social`: profiles, social and community handlers.
- `cenpaya-chat`: compatibility facade to the legacy API until chat-specific handlers are separated.
- `cenpaya-marketplace`: marketplace and order workflow handlers.
- `cenpaya-storage`: media, video and video lifecycle handlers.
- `cenpaya-ai`: AI assistant, AI indicators and search handlers.
- `cenpaya-admin`: admin, moderation and team workspace handlers.
- `cenpaya-control`: admin/financial control-plane facade.
- `cenpaya-supabase`: existing financial Worker moved intact from `worker/`.
- `cenpaya-growth`: referrals; boost/subscription paths fall through to the existing financial Worker until their campaign logic is extracted.
- `cenpaya-escrow`: facade to the existing financial Worker because escrow lifecycle logic remains mixed into its existing payment/order routes.
- `cenpaya-jobs`: scheduled processing functions; no new cron is enabled yet.
- `cenpaya-feed`: compatibility facade until a dedicated feed-ranking implementation is available.
- `cenpaya-cache`: private KV cache interface; KV remains non-authoritative.
- `cenpaya-gateway`: public router, CORS and service binding dispatch.

## Critical constraints
Supabase remains the source of truth. KV/Redis are disposable cache only, never authoritative for wallet balances, payment confirmation or escrow ownership. R2 holds media objects and Supabase holds metadata. Tigris/Backblaze video storage integration and the 180-second video cap must be preserved by the storage migration. No production secrets, database rows, SQL migrations, fee logic or payment balances were changed by this source move.

## Deployment sequencing
Do not change public DNS/routes or deploy the gateway until all Worker secrets/bindings and Service Bindings are configured and the CI checks pass. The old `cenpaya-api` Worker remains as gateway fallback during cutover. Do not activate `cenpaya-jobs` cron while the old API Worker cron is still active, to avoid duplicate processing.
