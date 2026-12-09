# CenPaya Worker topology (15 Workers)

This directory establishes the target ownership boundaries for the backend. The existing production frontend and both restored backend implementations remain in their current locations during this first, non-breaking organization phase.

## Public request path

Browser/mobile clients call only `cenpaya-gateway`. The gateway applies shared request limits, request-size/method checks, CORS and route dispatch using Cloudflare Service Bindings. Private Workers are not exposed as public routes. Internal service calls use authenticated service bindings; background work uses Queues or scheduled triggers.

## Worker ownership

| # | Worker | Owns |
|---:|---|---|
| 1 | `cenpaya-auth` | Supabase Auth session exchange, identity verification and auth-adjacent endpoints |
| 2 | `cenpaya-social` | Profiles, follows, community and social interactions |
| 3 | `cenpaya-chat` | Messaging APIs and chat authorization; Supabase Realtime remains the live transport where already used |
| 4 | `cenpaya-marketplace` | Listings, search-facing catalog APIs, orders and checkout orchestration (not payment settlement) |
| 5 | `cenpaya-storage` | R2 upload/download authorization, media metadata, video lifecycle and retention |
| 6 | `cenpaya-ai` | AI assistant, indicators, Gemini/AI Gateway and vector retrieval |
| 7 | `cenpaya-admin` | Admin, moderation, support and staff workspace APIs |
| 8 | `cenpaya-control` | Platform configuration, country/fee policy, feature flags and provider enablement policy |
| 9 | `cenpaya-supabase` | Existing financial Worker identity; payment providers, wallet operations and money-side RPC orchestration |
| 10 | `cenpaya-growth` | Referrals, subscriptions, advertising and Boosting Engine campaign lifecycle |
| 11 | `cenpaya-escrow` | Escrow state-machine orchestration, disputes, delivery evidence and settlement requests |
| 12 | `cenpaya-jobs` | Cron orchestration, reconciliation, queue consumers, retention and scheduled maintenance |
| 13 | `cenpaya-feed` | Feed Engine: organic ranking, discovery, personalization and clearly labelled sponsored placements |
| 14 | `cenpaya-cache` | Cache policy, invalidation, KV/Redis coordination, ephemeral counters and rate-limit support |
| 15 | `cenpaya-gateway` | Only public API entry point; routing, edge abuse controls and shared CORS |

## Safety and migration rules

- Supabase PostgreSQL/Auth remain the source of truth. KV, Redis and caches are disposable accelerators only.
- Never use cache values as authority for wallet balances, payment confirmations, escrow ownership or settlement status.
- Payment and escrow SQL/RPC behavior, fee calculations, idempotency and ledger semantics must be preserved exactly during extraction. No live financial mutation or migration is part of this code organization.
- The existing React frontend under `src/`, root build configuration and root lockfile are intentionally untouched.
- Existing `api-worker/` and `worker/` directories are the legacy execution packages during transition. Their current entry points and Worker names remain unchanged until replacements are proven by tests and a controlled cutover.
- Do not deploy these ownership folders until each contains a complete Worker entry point, environment contract, Wrangler config, tests and service-binding configuration.
- Extract one domain at a time. Keep route paths and response shapes backward compatible; gateway forwards the existing API paths until the frontend is deliberately migrated.
- Shared types/contracts should be extracted into a workspace package only after dependency boundaries are mapped. Do not create per-worker lockfiles; the target is one root npm workspace and one root lockfile.
- This first phase creates ownership boundaries and source mapping only; it does not claim that 15 deployable Workers already exist.
