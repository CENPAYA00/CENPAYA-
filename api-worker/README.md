# CenPaya API Gateway (`api-worker`, Cloudflare Worker `cenpaya-api`)

Backend-for-frontend of the app. **Supabase is the only database and the only auth.** This Worker owns neither.

## Responsibilities
- `POST /api/session/exchange`: swaps a Supabase access token for a 15-minute API session.
- Profiles, social, community, marketplace, orders, support, admin/staff workspace, search, AI assistant/indicator routes.
- Media: R2 signed URLs, uploads, video queue and lifecycle (retention purge).
- Cron (every minute): video queues, listing retention, cache invalidation outbox -> KV, media deletion queue -> R2.
- `/api/auth/*` returns 410 (sign-in is Supabase Auth).

## Supabase data layer
`src/supabase-db.ts` exposes a Supabase SQL adapter API (`prepare/bind/first/all/run/batch`) over Supabase RPC
(`public.api_exec`, `public.api_exec_batch`) using the service-role key, translating the few SQLite-only constructs.
The adapter is backed exclusively by Supabase Postgres. It does not bind to or connect to Cloudflare D1. Keep the service-role key a Worker secret only.

## Deploy
Cloudflare Workers Builds: root directory `api-worker`, branch `main`. See `wrangler.toml` for bindings/secrets.
Commands: `npm test`, `npm run typecheck`, `npm run build` (dry run).
