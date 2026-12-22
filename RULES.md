# CenPaya editing rules

## 1. Protect existing work
- Work directly on the existing `main` branch. Do not create a new working branch.
- Preserve unrelated features, routes, migrations, assets and data.
- Do not rewrite applied migration history or commit database exports, user rows or secrets.
- Prefer small, reviewable commits and verify each change.

## 2. Three-Worker architecture
- Exactly three Workers are deployable: `cenpaya-app`, `cenpaya-auth` and `cenpaya-supabase`.
- App is the only public API entry point.
- Auth and Financial are private Service Binding targets.
- Former Commerce, Social and Platform source folders are internal application modules only; do not restore their standalone Worker configurations.
- Supabase Auth is the only identity provider. Supabase PostgreSQL is the only application database.

## 3. Authentication and authorization
- Verify the Supabase Auth access token before trusting the caller.
- Derive the user UUID from the verified token, never from a request body.
- Never trust caller-supplied roles, permissions, owner IDs or actor IDs.
- Preserve RLS and database-side authorization for all financial and admin mutations.
- Do not auto-provision or merge users by email or phone during API authentication.

## 4. Administration and staff
- Super Admin is the single highest system role; there is no separate Owner role. Preserve Super Admin controls, financial controls, user management, permissions, audit logs, support, staff management and team communications.
- The separate engineering department feature is retired and must not be reintroduced.
- Do not remove general staff, support-agent or vice-admin functionality when removing department-specific code.

## 5. Financial safety
- `cenpaya-supabase` owns wallet balances, ledger, deposits, withdrawals, payments, subscriptions, referrals/rewards/withdrawals, boosts/campaigns, financial configuration, orders' monetary state, escrow and settlement.
- App may orchestrate marketplace and escrow requests, but all monetary state transitions must be authorized and performed by Financial.
- Payment initiation and settlement must be idempotent and fail closed when rate limiting, provider credentials or required schema is unavailable.
- Do not mark uncertain provider outcomes as completed or refund/reserve funds without a verified database transition.
- Do not deploy payment changes until the required migrations and tests are verified.

## 6. Media and video
- R2 (`cenpaya-media`) is primary for chat and marketplace/freelance listing videos; Tigris is the verified backup.
- Maximum video duration is 3 minutes (180 seconds) in both chat and listings.
- Standalone video posts/Reels and order-delivery videos are not supported.
- Enforce the limit in frontend, App API and processor.
- Enforce the limit in frontend, upload API and processor.
- Keep private media access signed and ownership-checked.

## 7. Secrets and deployment
- Never commit secrets or expose them in browser bundles.
- Configure Cloudflare bindings, variables and secrets in the dashboard.
- A GitHub commit or Wrangler dry run is not a deployment.
- Do not deploy or mutate production Cloudflare configuration without explicit approval.
