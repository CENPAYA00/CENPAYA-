# CenPaya Supabase Worker

This Cloudflare Worker handles CenPaya financial APIs and finance/admin operations. Supabase Auth is the sole identity authority; Supabase PostgreSQL is the sole application database.

## Identity and authorization

- The browser sends its Supabase Auth access token as a bearer token.
- The Worker verifies that token directly with Supabase Auth at `/auth/v1/user`.
- It derives the user UUID only from the verified Auth response and confirms the same UUID exists in `public.users`.
- The verified access token is used for Supabase requests, so existing RLS policies and financial authorization functions remain authoritative.
- The Worker never trusts a user ID or role from a request body, never maps accounts by email or phone, and never creates a profile during authentication.
- No secondary identity provider, identity assertion, or cross-database session lookup is used.
- Payment-only privileged operations use a separate 60-second Worker-signed JWT with the existing `authenticated` Postgres role and private `app_metadata.cenpaya_payment_worker` claim. Protected RPCs validate that claim. No service-role key or custom Postgres role is used.

## Cloudflare configuration

Variables:
- `SUPABASE_URL`: existing Supabase project URL.
- `CENPAYA_ORIGINS`: exact comma-separated frontend origins; no wildcard.
- `SUPABASE_JWT_ALGORITHM`: active Supabase signing algorithm used only for payment-worker JWTs.
- `PAYMENT_ENVIRONMENT`: `sandbox` or `production`.

Secrets:
- `SUPABASE_ANON_KEY`: project anon/publishable key, used with the verified user access token.
- HS256: `SUPABASE_JWT_SECRET`, the active project signing secret.
- RS256/ES256: `SUPABASE_JWT_PRIVATE_JWK` and, when required, `SUPABASE_JWT_KID`.

Do not put secret values in Git, browser bundles, Wrangler vars, or logs. Use Cloudflare Worker secrets. `worker/.dev.vars.example` contains placeholders only.

## Financial capabilities

- User-scoped wallet, ledger, order, escrow, top-up, withdrawal, and subscription routes.
- Admin finance, user, permission, KYC, dispute, escrow, payment-provider, and security routes.
- Staff invitations, role-scoped permissions, and the Supabase-backed team workspace.
- Marketplace listing prices are read directly from Supabase `public.listings`; checkout fees are recalculated by `cenpaya_calculate_platform_fee`.
- Marketplace checkout uses a Supabase idempotency table and the existing escrow trigger. Rate limiting uses the existing `check_rate_limit` RPC.
- Country settings are stored and read in Supabase; no projection to another database is performed.
- Fapshi and Campay are the implemented payment adapters. Other provider rows do not imply a working adapter.
- No payment webhook/callback endpoints are exposed. Uncertain provider outcomes remain pending for reconciliation.

## Database migrations

Apply and verify the required migrations in the connected Supabase project before enabling the corresponding routes:

1. `0001_secure_financial_worker_operations.sql`
2. `0002_attach_order_escrow_hold.sql`
3. `0003_wallet_status_and_withdrawal_finalizer.sql`
4. `0004_restrict_user_scoped_wallet_rpcs.sql`
5. `0005_escrow_buyer_fee_and_verified_delivery_settlement.sql`
6. `0006_freelance_service_escrow_tables.sql`
7. `0007_freelance_service_escrow_lifecycle.sql`
8. `0008_escrow_auto_settlement_and_dispute_resolution.sql`
9. `0009_team_management_system.sql`
10. `0010_marketplace_checkout_idempotency.sql`

Migration `0010` is newly committed and is not yet confirmed applied to the live database. It creates the per-user marketplace checkout idempotency table with RLS policies. Do not enable marketplace wallet checkout until it is applied and verified.

Historical migration files are retained as an audit trail; do not rewrite already-applied migration history. No live database data or schema is changed by editing this Worker branch.

## Local verification

From `worker/`:

```sh
npm install
npm run typecheck
npm test
npm run build
```

The build command is a Wrangler dry run and does not deploy. Deployment and Cloudflare dashboard changes require separate approval. The Worker name configured in `wrangler.toml` is `cenpaya-supabase-worker`. This branch has not been renamed; rename the existing GitHub branch to `supabase-worker` using repository branch settings before deployment.
