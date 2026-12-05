# CenPaya

CenPaya is a CEMAC-focused commerce and fintech application.

## Core architecture

- **Supabase Auth** is the only identity provider.
- **Supabase PostgreSQL** is the only application database and source of truth for profiles, roles, marketplace, support, administration, wallets, transactions, escrow and payment state.
- **Cloudflare Workers** provide API transport, scheduled jobs, integrations, media and edge processing. They use Supabase for persistent application data.
- **Cloudflare KV/R2**, Workers AI, Gemini and Upstash Redis provide cache, object storage and supporting infrastructure—not a second relational database.

## Existing branches and Workers

- `main`: frontend application and Supabase integration.
- `Api-worker`: general Cloudflare API Worker source for `cenpaya-api`, including Cron, KV, R2, AI, media, staff/support APIs and provider integrations.
- `migration/supabase-worker-api`: existing financial Worker source, being converted to direct Supabase Auth and PostgreSQL. This existing branch is intended to become `supabase-worker`; no new working branch is required.

The financial Worker Wrangler slug is `cenpaya-supabase-worker`. The existing GitHub branch still needs to be renamed to `supabase-worker` in repository settings.

## Provider ownership

- Brevo: Supabase SMTP provider.
- Resend: general API Worker email integration.
- Tigris: primary video object storage.
- Backblaze B2: video backup only.
- Gemini, Workers AI and Upstash Redis: configured through the general API Worker where used.
- Payment provider credentials: configured as secrets in the financial Worker and stored/managed through the approved Supabase vault flow.

## Administration and staff

The application retains owner/super-admin controls, user management, finance, wallets, escrow, payments, permissions, security, audit, support and general staff/team workspace features. The separate engineering department feature has been removed from the active application and API Worker code. General staff, support agents, vice-admin workflows and team chat remain.

## Safety rules

- Never create a second identity provider or application database.
- Never trust caller-supplied user IDs, roles or permissions; derive identity from the verified Supabase Auth token.
- Preserve live financial records and migration history. Do not drop historical data or database objects without dependency review and explicit approval.
- Keep secrets out of Git and browser bundles.
- Do not deploy Workers or change Cloudflare dashboard secrets/bindings without explicit deployment approval.
- Marketplace checkout and payment routes must fail closed if required Supabase migrations, rate limits or provider configuration are missing.

## Video limits

The maximum user-uploaded video duration is **180 seconds**. Tigris is primary storage; Backblaze B2 is backup. Enforce the duration limit in the upload API, processor and frontend—not only in the UI.
