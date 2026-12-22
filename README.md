# CenPaya

CenPaya is a CEMAC-focused commerce and fintech application.

## Core architecture

- **Supabase Auth** is the only identity provider.
- **Supabase PostgreSQL** is the only application database and source of truth for profiles, roles, marketplace, support, administration, wallets, transactions, escrow and payment state.
- **Cloudflare Workers** provide API transport, scheduled jobs, integrations, media and edge processing. They use Supabase for persistent application data.
- **Cloudflare KV/R2**, Workers AI, Gemini and Upstash Redis provide cache, object storage and supporting infrastructure—not a second relational database.

## Worker architecture

- `main` is the source of truth for the frontend and exactly three deployable Cloudflare Workers: `cenpaya-app`, `cenpaya-auth` and `cenpaya-supabase`.
- `workers/cenpaya-app` is the only public application/API entry point. It owns social, marketplace, media, AI, moderation, administration and application background jobs.
- `workers/cenpaya-auth` privately owns login/session exchange and email/SMS verification.
- `workers/cenpaya-supabase` privately owns all financial APIs and operations, including wallet, ledger, payments, subscriptions, referrals/rewards/withdrawals, boosts/campaigns and financial administration.
- `workers/shared` contains shared authentication, database and runtime helpers. Existing domain source modules are imported by `cenpaya-app`; they are not separate deployment targets.
- All browser API traffic uses `VITE_CENPAYA_GATEWAY_URL`, now pointed directly at the public `cenpaya-app` Worker. Do not expose Auth or Financial Worker URLs to the browser.
- Unknown API routes return 404. There is no legacy API fallback.

## Provider ownership

- Brevo: Supabase SMTP provider.
- Resend: Auth for verification and App for notification delivery.
- Cloudflare R2 (`cenpaya-media`): primary storage for marketplace and freelance listing videos.
- Tigris: verified backup for listing video source files, HLS renditions and thumbnails.
- Gemini, Workers AI, KV, R2 and Upstash Redis: configured on `cenpaya-app` where used.
- Payment provider credentials: configured as secrets on `cenpaya-supabase` and managed through the approved Supabase vault flow.

## Administration and staff

The application has one highest role: Super Admin. The former Owner role is merged into Super Admin; there is no separate higher Owner role. Super Admin retains user management, finance, wallets, escrow, payments, permissions, security, audit, support and general staff/team workspace controls. The separate engineering department feature has been removed from the active application and API Worker code. General staff, support agents, vice-admin workflows and team chat remain.

## Safety rules

- Never create a second identity provider or application database.
- Never trust caller-supplied user IDs, roles or permissions; derive identity from the verified Supabase Auth token.
- Preserve live financial records and migration history. Do not drop historical data or database objects without dependency review and explicit approval.
- Keep secrets out of Git and browser bundles.
- Do not deploy Workers or change Cloudflare dashboard secrets/bindings without explicit deployment approval.
- Marketplace checkout and payment routes must fail closed if required Supabase migrations, rate limits or provider configuration are missing.

## Video limits

Videos are supported only on marketplace and freelance listings/services. The maximum duration is **20 minutes (1,200 seconds)**. Cloudflare R2 is primary storage and Tigris is the backup. Enforce the duration limit in the upload API, processor and frontend—not only in the UI. Standalone video posts, Reels, chat videos and order-delivery videos are not supported.
