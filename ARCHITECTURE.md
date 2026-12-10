# CenPaya architecture

## Single source of truth

Supabase Auth owns authentication and sessions. Supabase PostgreSQL owns every application record, including profiles, staff roles, permissions, marketplace content, support, settings, wallet balances, payments, escrow, orders and audit records.

Cloudflare services are infrastructure around Supabase, not alternate application databases. No Worker may authenticate a user through a second identity system or maintain a separate writable copy of an application profile.

## Repository layout

The active Worker source is maintained together on `main`. Each Cloudflare Worker has its own folder under `workers/` and shared helpers live in `workers/shared/`. The former `api-worker/` source directory has been removed from `main`; the deployed Cloudflare service `cenpaya-api` is retained only as an optional compatibility fallback until the gateway route map is verified and the fallback is disabled. This change does not delete Cloudflare Workers or alter other Git branches.

## Worker identity

Every Worker verifies Supabase Auth access tokens. The financial Worker verifies the bearer directly with Supabase Auth and confirms the same UUID exists in `public.users`. The verified access token is used for RLS-protected Supabase operations. Payment-only privileged RPCs may use a short-lived Worker-signed capability token; it is not returned to the browser.

Never trust user IDs, roles or permissions in request bodies. Never match or merge users by email or phone. Do not auto-create a profile during authentication.

## Domain Workers

`cenpaya-gateway` is the only public entry point and routes by the map in `docs/ROUTES.md`. Domain Workers (auth, social, chat, feed, marketplace, storage, ai, admin, control, growth, escrow, jobs, cache, financial) own their routes; the deployed legacy `cenpaya-api` is a last-resort fallback that logs every path it serves so it can be switched off with `LEGACY_FALLBACK=off`. Supabase is the persistent store for all of them. Provider secrets belong in Cloudflare Worker secrets.

## Financial Worker

The financial API Worker lives in `workers/cenpaya-supabase` and deploys under the Cloudflare name `cenpaya-supabase-worker`. It handles financial APIs and provider integrations using Supabase Auth, RLS and approved financial RPCs. It must not depend on another Worker for identity, listing prices, rate limiting, country settings or user-role synchronization.

The Supabase-native marketplace checkout idempotency migration `0010_marketplace_checkout_idempotency.sql` must be applied and verified before enabling the updated marketplace checkout route.

## Email and storage

- Brevo is configured as the Supabase SMTP provider.
- Resend is used by the Auth and Chat Workers for verification and notification delivery.
- Tigris is primary video storage.
- Backblaze B2 is backup only.
- User-uploaded videos have a strict 180-second maximum, enforced server-side and in the processor.

## Administration and staff

Keep the existing owner/super-admin backend and its financial, user, permissions, security, audit, support and staff-management capabilities. The separate engineering department feature is no longer part of the active application. Do not remove general staff, support-agent, vice-admin, team-chat or operational admin features.

## Change safety

Do not overwrite live data, drop historical schemas or remove applied migration files without a dependency audit. Additive migrations and code changes should be verified before deployment. GitHub changes do not deploy Cloudflare Workers or configure dashboard bindings/secrets; those are separate operations.
