# CenPaya

CenPaya is a CEMAC-focused commerce and fintech application.

## Core architecture

- **Supabase Auth** is the only identity provider.
- **Supabase PostgreSQL** is the only application database and source of truth for profiles, roles, marketplace, support, administration, wallets, transactions, escrow and payment state.
- **Cloudflare Workers** provide API transport, scheduled jobs, integrations, media and edge processing. They use Supabase for persistent application data.
- **Cloudflare KV/R2**, Workers AI, Gemini and Upstash Redis provide cache, object storage and supporting infrastructure—not a second relational database.

## Worker architecture

- `main` is the source of truth for the frontend and all 15 Cloudflare Worker packages.
- `workers/cenpaya-gateway` is the only public API entry point.
- The 14 domain/infrastructure Workers are private and reached through Gateway Service Bindings.
- `workers/shared` contains shared authentication, database and runtime helpers.
- All browser API traffic uses `VITE_CENPAYA_GATEWAY_URL`; do not configure direct public URLs for individual Workers.
- Unknown API routes return 404. There is no legacy API fallback.

## Provider ownership

- Brevo: Supabase SMTP provider.
- Resend: Auth and Chat Workers for verification and notification delivery.
- Tigris: primary video object storage.
- Backblaze B2: video backup only.
- Gemini, Workers AI and Upstash Redis: configured on the domain Workers that use them.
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
