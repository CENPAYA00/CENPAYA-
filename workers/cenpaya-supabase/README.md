# cenpaya-supabase — Financial Worker

This Worker owns CenPaya's financial domain only.

## Responsibilities

- Wallet deposits/top-ups and withdrawals.
- Referral reward credits and referral withdrawals.
- Marketplace order payments and service/order escrow.
- Subscription and membership payments.
- Boost purchase/payment operations.
- Payment-provider initiation, status verification and confirmations.
- Financial administration, authorization and ledger/escrow controls.
- Payment-provider configuration and credentials.

## Security

- Supabase Auth validates the caller's access token; the Worker never trusts a caller-supplied user ID or role.
- Supabase RLS and narrowly scoped financial RPCs remain the source of authorization and ledger truth.
- Provider credentials are stored in protected Supabase configuration or Cloudflare Worker secrets as required by the provider integration; never put secret values in frontend VITE variables or commit them.
- Payment-worker JWT signing secrets are Cloudflare Worker secrets. The short-lived payment-worker JWT is never returned to the browser.
- The internal escrow reconciliation endpoint requires `ESCROW_INTERNAL_SECRET`.
- Non-financial profile, social/feed, marketplace listing management, identity administration, staff/team, support, moderation, KYC, media, chat, and platform-control APIs are not exposed by this Worker.

## Required Cloudflare configuration

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_JWT_ALGORITHM`
- `SUPABASE_JWT_SECRET` (HS256) or `SUPABASE_JWT_PRIVATE_JWK` (RS256/ES256)
- `SUPABASE_JWT_KID` (optional)
- `ESCROW_INTERNAL_SECRET`
- `CENPAYA_ORIGINS`
- `PAYMENT_ENVIRONMENT`

## Routes

The Worker retains financial checkout/order and service-escrow routes, wallet and ledger reads, referral/subscription/wallet/boost payment routes, provider confirmation/status routes, and financial admin/provider configuration routes. All other API paths return `404 not_found`.

SQL migration files are retained as historical schema assets; this code-scope cleanup does not rewrite or delete migration history or apply database changes.
