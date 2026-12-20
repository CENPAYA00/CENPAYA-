# CenPaya 2.0: safe foundation

Status: design and verification baseline, NOT deployed. This branch is isolated from `main`.

## Non-negotiable constraints

- Preserve the existing **sidebar** as the complete navigation directory. The home screen should be a focused feed/discovery screen, not a grid of every feature.
- Preserve Supabase Auth as the sole identity provider and Supabase PostgreSQL as the application source of truth.
- Preserve all wallet, ledger, escrow, payment, subscription and migration history. No destructive migrations or synthetic financial records.
- Do not deploy or change production secrets/bindings without separate approval.
- Keep `cenpaya-app` as the only browser-facing API Worker, `cenpaya-auth` and `cenpaya-supabase` as private service-binding targets.

## Navigation design

Bottom navigation (frequent actions): Home, Market, Chat, Wallet, Profile.
Sidebar (full feature directory): Home; Marketplace (Products and Freelance Services as tabs); My listings/services; Boosting; AI assistant; Community; Wallet and transactions; Support; Settings; authorized admin tools. Do not remove existing sidebar capabilities until replacements are verified.

Home: concise search, feed, featured products/services, notifications. No wallet balance by default and no giant action grid. The sidebar remains available from the app shell.

## API contract baseline

Browser -> `VITE_CENPAYA_GATEWAY_URL` -> `cenpaya-app` -> private `AUTH` / `FINANCIAL` bindings or app-owned handlers -> Supabase. Browser direct Supabase calls are permitted only for explicitly documented, RLS-protected flows (for example avatar upload).

Before implementing a screen, record: HTTP method + path; caller; expected auth; Worker target; handler; Supabase table/RPC; response shape; error states; test case. Keep a single contract inventory in `api-contract-inventory.md`.

## Immediate known mismatches to investigate

- `workers/cenpaya-app/src/routes.ts` deliberately returns `null` for several routes (e.g. `POST /api/posts`, `POST /api/market/listings`, `GET /api/market/categories`). The gateway returns 404 for `null`. Verify that their frontend callers actually use RLS-protected direct Supabase operations rather than the gateway.
- Confirm production Pages has `VITE_CENPAYA_GATEWAY_URL` set to the deployed public app Worker. The `.env.example` is not evidence of production configuration.
- Check `AUTH` and `FINANCIAL` service bindings and required secrets on the deployed app Worker.
- Avatar upload uses Supabase Storage `avatars` and RPC `set_my_avatar`; an RPC error currently may return a public URL without saving the profile record. Verify RLS, bucket access, RPC, and persisted avatar URL.
- Boosting modal intentionally blocks social post boosting; listing boosts require selected tier, eligibility, finance endpoint and wallet settlement. Never simulate successful payment.
- Country administration calls `/api/v1/admin/regions` and `/api/v1/admin/rpc/*`; verify routing, role authorization and corresponding RPCs.

## Release gates

1. Baseline production behavior and capture failing request/response codes (no secret values).
2. Add tests for every API contract and auth/role boundary.
3. Verify RLS and financial idempotency in a staging Supabase project with test data only.
4. Validate frontend states: loading, empty, permission denied, offline, server error, retry.
5. Verify in staging: signup/login, avatar persistence, country settings, product/service listing, wallet reads, sandbox financial actions, boost activation, AI and messaging.
6. Review migrations and secrets separately; do not automatically promote staging to production.

## Work sequence

1. Inventory routes and environment configuration.
2. Establish typed API client and contract tests.
3. Preserve sidebar, simplify home, unify Market products/services tabs.
4. Stabilize auth/profile/country/marketplace workflows.
5. Audit wallet/ledger/payment/escrow before any financial change.
6. Complete boost, AI and media integration; add regression tests.

No production resources are modified by this document.
