# CenPaya backend — six-Worker target

The backend is being consolidated into six deployed Cloudflare Workers. Shared TypeScript helpers remain in `workers/shared/src`. During the migration, the former domain folders remain as source modules so their working route handlers and background processors can be reused without rewriting business logic.

## Six deployed Workers

1. **`cenpaya-gateway`** — the only public entry point. CORS, rate limiting, route ownership and dispatch through five private Service Bindings.
2. **`cenpaya-auth`** — Supabase Auth sessions, OTP verification, password reset and email/SMS provider delivery.
3. **`cenpaya-social`** — profiles, social feed, posts, community, chat, notifications and push delivery. The Chat and Feed source modules are imported by this Worker.
4. **`cenpaya-commerce`** — marketplace, listings, order workflows, referrals, boosts, subscriptions and escrow request orchestration. It calls Financial for all money operations.
5. **`cenpaya-supabase`** — the existing Financial Worker, retaining its deployed name for compatibility. Owns wallet, ledger, payments, provider integrations and escrow settlement authority.
6. **`cenpaya-platform`** — media/video storage routes, AI, admin/moderation, control-plane routing, cache operations and scheduled platform processing. Its scheduled handler is ready; the cron trigger remains disabled until the old Jobs cron has been disabled.

## Source modules retained during consolidation

The existing `cenpaya-chat`, `cenpaya-feed`, `cenpaya-marketplace`, `cenpaya-growth`, `cenpaya-escrow`, `cenpaya-storage`, `cenpaya-ai`, `cenpaya-admin`, `cenpaya-control`, `cenpaya-jobs` and `cenpaya-cache` folders are being used as internal code modules by the six target Workers. Their standalone Wrangler configs have been removed, except for a temporary `cenpaya-jobs` retirement config with its cron removed. Redeploy that one config once to disable any already-deployed Jobs cron, then remove its temporary config. Their source code is retained until the consolidated Workers pass CI and production smoke tests.

## Critical constraints

- Supabase PostgreSQL and Supabase Auth remain the only application database and identity source. No D1 database is introduced.
- Financial is the sole authority for balances, ledger writes, payment confirmation and escrow settlement.
- KV/Redis are disposable caches only, never authoritative for financial state.
- Tigris remains primary video storage and Backblaze B2 remains backup. The server-side 180-second video duration cap must remain enforced by the processor.
- Keep all existing admin, moderation, team, support-agent and operational staff features.
- Do not delete source modules, applied migrations, live database records or Cloudflare resources until the consolidated replacement is verified.

## Deployment safety

GitHub changes do not deploy Cloudflare Workers or copy secrets, R2/KV bindings, AI bindings or Service Bindings. Before production cutover, copy the existing secrets and resource bindings to the new Commerce and Platform Workers, verify the video processor URL/token, then deploy the private services and finally the Gateway. Remove old Cloudflare Worker deployments only after successful smoke tests. The Gateway is configured as the only Worker with `workers_dev = true`; private Workers use `workers_dev = false`.
