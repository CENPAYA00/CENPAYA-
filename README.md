# CenPaya

CenPaya is a CEMAC-focused commerce and fintech application maintained in a single repository.

## Repository layout

- `src/` and `public/`: frontend application and static assets (the repository root is the frontend package).
- `api-worker/`: Cloudflare API gateway Worker (all data in Supabase), including its Wrangler configuration and tests.
- `database/d1/`: D1 schema reference and migrations.
- `supabase/`: Supabase CLI project, Edge Functions, and migrations.
- `video-processor/`: video processing service.
- `.github/workflows/`: CI workflows.

Existing paths are kept stable because Vite, Wrangler, Supabase CLI, migrations, and CI depend on them. See ARCHITECTURE.md before changing project boundaries or moving deployment-sensitive files.

## Backend split

- **Supabase Auth:** email/password registration and login, Google sign-in, email verification, password reset, and the browser authentication session.
- **Cloudflare Worker + D1:** application profiles, marketplace, social content, chat, notifications, and general application data. The API Worker validates Supabase access tokens and issues short-lived D1 session tokens for existing APIs.
- **Supabase:** financial operations, referrals, boosts, subscriptions, platform API vault, and the complete admin/super-admin control plane, including roles, permissions, staff access, audit, platform settings, and administrative actions.

The API Worker does not own email/password or Google authentication. Its short-lived session token remains the identity credential for existing D1 APIs and the private Supabase Worker service binding. Phone verification remains on the existing D1 OTP route for account verification settings. Keep authenticated API responses out of PWA caches.

## Local commands

Frontend: `npm run dev`, `npm run build`, and `npm run preview`.

API Worker convenience commands from the repository root:

- `npm run d1:dev`
- `npm run d1:typecheck`
- `npm run d1:test`
- `npm run d1:build` (Wrangler dry-run build; does not deploy)

These delegate to the scripts in `api-worker/package.json`. Copy `.env.example` to `.env.local` and set the required frontend URLs and public keys. Never add Supabase service-role credentials to frontend environment variables.
