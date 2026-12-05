# CenPaya architecture

## Single source of truth

Supabase Auth owns authentication and sessions. Supabase PostgreSQL owns every application record, including profiles, staff roles, permissions, marketplace content, support, settings, wallet balances, payments, escrow, orders and audit records.

Cloudflare services are infrastructure around Supabase, not alternate application databases. No Worker may authenticate a user through a second identity system or maintain a separate writable copy of an application profile.

## Branch responsibilities

| Existing branch | Responsibility |
|---|---|
| `main` | React frontend and Supabase client integration |
| `Api-worker` | General API Worker: Cron, KV, R2, AI, media, search, social, support, staff workspace and integrations |
| `migration/supabase-worker-api` | Financial Worker: wallet, ledger, orders, escrow, top-ups, withdrawals, memberships, payment gateways and financial admin |

The existing financial branch is intended to be renamed to `supabase-worker`; do not create a replacement branch. The general API Worker branch is spelled `Api-worker` in GitHub. Preserve those existing branches while the work is completed.

## Worker identity

Both Workers verify Supabase Auth access tokens. The financial Worker verifies the bearer directly with Supabase Auth and confirms the same UUID exists in `public.users`. The verified access token is used for RLS-protected Supabase operations. Payment-only privileged RPCs may use a short-lived Worker-signed capability token; it is not returned to the browser.

Never trust user IDs, roles or permissions in request bodies. Never match or merge users by email or phone. Do not auto-create a profile during authentication.

## General API Worker

The `Api-worker` branch hosts the general API Worker `cenpaya-api`. It handles app API routes, scheduled maintenance, KV cache, private R2 media, AI/search, and general staff/support workflows. Supabase is its persistent data store. Provider secrets such as Resend, Gemini and optional Redis credentials belong in Cloudflare Worker secrets.

## Financial Worker

The existing `migration/supabase-worker-api` branch hosts the financial API Worker, currently configured with Wrangler slug `cenpaya-supabase`. It handles financial APIs and provider integrations using Supabase Auth, RLS and approved financial RPCs. It must not depend on another Worker for identity, listing prices, rate limiting, country settings or user-role synchronization.

The Supabase-native marketplace checkout idempotency migration `0010_marketplace_checkout_idempotency.sql` must be applied and verified before enabling the updated marketplace checkout route.

## Email and storage

- Brevo is configured as the Supabase SMTP provider.
- Resend is used by the general API Worker for application email.
- Tigris is primary video storage.
- Backblaze B2 is backup only.
- User-uploaded videos have a strict 180-second maximum, enforced server-side and in the processor.

## Administration and staff

Keep the existing owner/super-admin backend and its financial, user, permissions, security, audit, support and staff-management capabilities. The separate engineering department feature is no longer part of the active application. Do not remove general staff, support-agent, vice-admin, team-chat or operational admin features.

## Change safety

Do not overwrite live data, drop historical schemas or remove applied migration files without a dependency audit. Additive migrations and code changes should be verified before deployment. GitHub changes do not deploy Cloudflare Workers or configure dashboard bindings/secrets; those are separate operations.
