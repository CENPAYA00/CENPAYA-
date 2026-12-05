# CenPaya — Application Architecture

## Overview
CenPaya is a CEMAC-focused commerce and fintech application. The frontend is a React single-page application built with Vite and delivered as a Progressive Web App.

## Repository layout
- `src/`, `public/`, and the root Vite configuration: frontend application.
- `supabase/`: Supabase CLI configuration, migrations, and Edge Functions.
- `workers/`: Cloudflare edge utilities. The legacy `workers/cenpaya-api-secure` D1 utility has been retired and now returns HTTP 410.
- `archive/d1-legacy/`: read-only historical D1 schema/migration reference; not a deployable backend.
- `video-processor/`: video processing service.
- `.github/workflows/`: CI workflows.

The browser-facing API gateway URL is configured through `VITE_CENPAYA_API_URL`. The gateway is transport/edge infrastructure only; it must authenticate Supabase access tokens and use Supabase Postgres/RPCs for persistent application data. Its deployed source is not present in this main-branch tree, so do not assume a Worker deployment is covered by this repository.

## Single source of truth: Supabase
**Supabase Postgres is the only application database. Supabase Auth is the only identity provider. There is no active D1 database or D1 session flow.**

All persistent domains live in Supabase:
- Identity and profiles: Supabase Auth plus `public.users` and related profile/security tables.
- Social and community: posts, comments, reactions, follows, communities, reports, and feed preferences.
- Chat and notifications: threads, members, messages, attachments, notification records and device registrations.
- Marketplace: listings, orders, service orders, delivery evidence, disputes and reviews.
- Money: wallets, top-ups, withdrawals, transactional ledger, escrow, referrals, subscriptions, boosts, payment methods and gateway reconciliation.
- Administration: roles, permissions, staff workspaces, audit logs, platform settings, feature flags, regions and support operations.

The `d1_import` and `archive_demo` schemas in the live Supabase project are retained historical import/archive areas. They are not runtime application databases. Do not read or write them from the app, API gateway, or Edge Functions. The `archive/d1-legacy/` folder is reference material only.

## Authentication and authorization
1. The browser authenticates with Supabase Auth using the publishable/anon key.
2. Supabase issues and refreshes the access token; the browser sends it as a Bearer token to Supabase APIs, Edge Functions, or an approved Cloudflare gateway.
3. Every server-side gateway must validate the token with Supabase Auth and derive the actor ID from the verified token. Never trust a user ID supplied in request JSON or query parameters.
4. Supabase RLS is the authorization boundary for browser Data API access. Use owner-scoped policies based on `auth.uid()` and role checks backed by trusted database state or app metadata.
5. Service-role/secret keys stay in server-side secrets only. Never place them in `VITE_*` variables.

## Data access
- Prefer the typed Supabase client for table queries and RPCs.
- Use Edge Functions or the Cloudflare gateway only for server-only credentials, webhooks, provider callbacks, media processing, and operations that must not run in the browser.
- Any edge service that handles persistent data must write to Supabase only.
- Never add D1 bindings, D1 SQL, D1 migrations, D1 session signing, or D1-to-Supabase synchronization.
- Existing `d1*` frontend exports are temporary compatibility names. Their implementation uses Supabase Auth/Postgres and must not reintroduce D1 behavior.

## Migrations
Supabase migrations are the only active database migration stream. Before proposing a schema change, compare the live project schema and migration history. Do not apply production migrations unless explicitly requested. Never commit database exports, user rows, secrets, or personal records.

## PWA caching
Cache versioned static assets and public images only. Never cache authenticated API responses, profile data, chat, wallet balances, payment records, or other private data.

## Environment
Copy `.env.example` to `.env.local`. Set the Supabase project URL and publishable/anon key. Set edge gateway URLs only when those services are deployed and required. Never expose a service-role key or private provider credential in a Vite environment variable.
