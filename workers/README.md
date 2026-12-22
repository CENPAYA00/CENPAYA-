# CenPaya backend — three deployable Cloudflare Workers

The only deployment targets are `cenpaya-app`, `cenpaya-auth`, and
`cenpaya-supabase`.

## Worker responsibilities

### `cenpaya-app`

- The single public Worker entry point for browser-to-Worker requests.
- Chat message moderation checks and offline notification delivery; message
  history and live delivery use Supabase Postgres and Supabase Realtime.
- Media upload/download, video processing and lifecycle, AI features,
  application moderation/admin tools, cache and application background jobs.
- Forwards authentication and financial requests through private service
  bindings. It does not perform money movements or hold payment-provider keys.

### `cenpaya-auth`

- Email and SMS verification, password-reset codes, code attempt limits,
  session exchange/security, and email/SMS provider delivery.
- Supabase Auth remains the identity and password source of truth.

### `cenpaya-supabase`

- The only owner of deposits, withdrawals, referral rewards/withdrawals,
  escrow/order payments, subscriptions/membership payments and boost charges.
- Payment-provider initiation, verification/confirmation, financial
  authorization, ledger/settlement and all payment-provider credentials.
- Non-financial application data is accessed from the browser through the
  Supabase client and authenticated Supabase APIs protected by RLS.

## Shared rules

- Supabase PostgreSQL and Supabase Auth are the only application database and
  identity source. Do not add D1.
- The browser uses the public `cenpaya-app` Worker for Worker-owned features.
  Auth and Financial remain private service-binding targets.
- The browser may access non-financial Supabase data directly only through
  authenticated sessions, safe RPCs and RLS-protected tables/views.
- Payment-provider credentials, wallet mutations, payment initiation,
  confirmations and settlement stay inside `cenpaya-supabase`.
- Keep secrets in Cloudflare Worker secrets. Never commit secret values or put
  privileged credentials in frontend `VITE_` variables.
- R2 (`cenpaya-media`) is primary for chat and marketplace/freelance listing videos; Tigris is the verified backup.
- Enforce the 3-minute (180-second) video duration cap in frontend, App API and processor.
- Keep the four-hour application maintenance schedule in `cenpaya-app`.
- GitHub source changes do not deploy Workers or alter the live Supabase
  database. Perform production cutover only after approval and smoke tests.
