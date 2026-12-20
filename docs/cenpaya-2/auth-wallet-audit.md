# Auth and wallet verification: source audit

Scope: read-only review of GitHub source. Production configuration, live runtime behavior and balances have NOT been verified.

## Auth chain

1. `src/lib/supabaseApi.ts`: Supabase Auth login; POST `/api/session/exchange` with Supabase access JWT.
2. `workers/cenpaya-app/src/routes.ts`: `/api/session/*` and `/api/auth/*` go to private `AUTH` service binding.
3. `workers/cenpaya-auth/src/index.ts`: verification handler first, then session exchange handler.
4. `workers/cenpaya-auth/src/supabase-auth.ts`: token lookup via Supabase `/auth/v1/user`; email confirmation check; UUID-based profile lookup; rate limit 120 exchanges per 900 seconds; 900-second session response. This handler can INSERT or UPDATE a profile, so it must not be used as a read-only diagnostic.
5. Frontend exchange errors are caught and converted to null, potentially hiding the initial error. Requires a separate tested change.

## Wallet route map

- GET `/api/v1/wallet` -> `cenpaya-app` FINANCIAL binding -> `cenpaya-supabase/src/index.ts` -> `handleAuthenticatedApi` in `routes.ts`. Existing `tests/routes.test.mjs` asserts wallet ownership is filtered to the authenticated user and a mocked `available_funds` value is returned.
- POST `/api/v1/wallet/topups` and GET `/api/v1/wallet/topups/{id}`: frontend `src/pages/WalletTopup.tsx`; financial `payments.ts` contains topup POST handler.
- POST `/api/v1/wallet/withdrawals` and GET `/api/v1/wallet/withdrawals/{id}`: frontend `src/pages/Withdraw.tsx`; financial `payments.ts` contains withdrawal POST handler. ReferralWithdraw also calls withdrawals.
- Financial `src/index.ts` authenticates Supabase JWT before dispatching to payment and general routes; configured CORS origin may reject browser requests from other domains.

## Outstanding checks

- Inspect exact wallet response shapes and balance source tables against frontend display.
- Verify payment handler idempotency, ownership, rate limits and status polling in sandbox only.
- Run existing financial tests and build; the presence of tests does not mean they passed.
- Verify Cloudflare service binding and Pages gateway URL with appropriate read permissions.
- Never perform live POST payments, withdrawals, escrow reconciliation, migrations, or wallet updates as diagnostics.

## Frontend change status

A reusable `AsyncStatus` component and an avatar RPC-error handling correction have been committed on the isolated branch. The status component is not yet integrated into screens; the avatar change still needs staging tests.
