# CenPaya editing rules

## 1. Protect existing work
- Work on the existing `main`, `Api-worker`, and `migration/supabase-worker-api` branches.
- Do not create a new working branch.
- Preserve unrelated features, routes, migrations, assets and data.
- Do not rewrite applied migration history or commit database exports, user rows or secrets.
- Prefer small, reviewable commits and verify each change.

## 2. One backend authority
- Supabase Auth is the only identity provider.
- Supabase PostgreSQL is the only application database.
- Every Worker and Edge Function must use Supabase for persistent application data.
- Cloudflare KV and R2 are infrastructure services only; they are not alternate relational stores.
- Do not add a second identity provider, session authority, database, profile projection or cross-database synchronization path.
- Use canonical Supabase client and API names in all new code.

## 3. Authentication and authorization
- Verify the Supabase Auth access token before trusting the caller.
- Derive the user UUID from the verified token, never from a request body.
- Never trust caller-supplied roles, permissions, owner IDs or actor IDs.
- Preserve RLS and database-side authorization for all financial and admin mutations.
- Do not auto-provision or merge users by email or phone during API authentication.

## 4. Administration and staff
- Preserve Owner and Super Admin functionality, financial controls, user management, permissions, audit logs, support, staff management and team communications.
- The separate engineering department feature is retired and must not be reintroduced.
- Do not remove general staff, support-agent or vice-admin functionality when removing department-specific code.

## 5. Financial safety
- Wallet balances, ledger, payments, orders, escrow, disputes and settlement remain in Supabase.
- Payment initiation and settlement must be idempotent and fail closed when rate limiting, provider credentials or required schema is unavailable.
- Do not mark uncertain provider outcomes as completed or refund/reserve funds without a verified database transition.
- Do not deploy payment changes until the required migrations and tests are verified.

## 6. Media and video
- Tigris is primary video storage; Backblaze B2 is backup only.
- Maximum uploaded video duration is 180 seconds.
- Enforce the limit in frontend, upload API and processor.
- Keep private media access signed and ownership-checked.

## 7. Secrets and deployment
- Never commit secrets or expose them in browser bundles.
- Configure Cloudflare bindings, variables and secrets in the dashboard.
- A GitHub commit or Wrangler dry run is not a deployment.
- Do not deploy or mutate production Cloudflare configuration without explicit approval.
