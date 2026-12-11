# CenPaya architecture

## Single source of truth

Supabase Auth owns authentication and sessions. Supabase PostgreSQL owns every application record, including profiles, staff roles, permissions, marketplace content, support, settings, wallet balances, payments, escrow, orders and audit records.

Cloudflare services are infrastructure around Supabase, not alternate application databases. No Worker may authenticate a user through a second identity system or maintain a separate writable copy of an application profile.

## Six-Worker deployment target

- `cenpaya-gateway` is the only public entry point. It routes requests to five private Workers using Cloudflare Service Bindings.
- `cenpaya-auth` owns signup/session exchange, OTP, password reset and verification delivery.
- `cenpaya-social` owns profiles, posts, community, chat, feed, notifications and push delivery.
- `cenpaya-commerce` owns marketplace listings, orders, referrals, boosts, subscriptions and escrow request orchestration.
- `cenpaya-supabase` remains the Financial Worker and sole authority for wallet, ledger, payment and escrow settlement operations.
- `cenpaya-platform` owns media/video routes, AI, admin/moderation, control-plane routing, cache operations and scheduled platform processing.

The former domain Worker code has been moved under the owning six Workers in their `modules/` directories. Those modules are bundled into their owning Worker and have no independent Wrangler deployment configurations or Worker entrypoints.

## Identity and financial security

The Auth Worker verifies Supabase Auth access tokens during signup and session exchange. It issues a short-lived CenPaya API session for the domain Workers, which validate the hashed session token against `public.user_sessions` and confirm the linked account remains active. The Financial Worker verifies the Supabase Auth bearer directly with Supabase Auth and confirms the same UUID exists in `public.users`. The service-role database adapter is server-only; payment-only privileged RPCs use the Financial Worker’s authorization checks and are never exposed to the browser.

Never trust user IDs, roles or permissions in request bodies. Never match or merge users by email or phone. Do not auto-create a profile during authentication.

Financial is the sole authority for wallet balances, ledger writes, payment authorization, provider confirmation and escrow settlement. Commerce may request financial operations but must never independently modify balances.

## Email and storage

- Brevo is configured as the Supabase SMTP provider.
- Resend is used for application verification and notification delivery.
- Tigris is primary video storage.
- Backblaze B2 is backup only.
- User-uploaded videos have a strict 180-second maximum, enforced server-side and in the processor.
- R2 remains the shared media bucket for images and attachments; its binding must be copied to Social, Commerce and Platform where their code accesses it.

## Administration and staff

Keep the existing owner/super-admin backend and its financial, user, permissions, security, audit, support and staff-management capabilities. Do not remove general staff, support-agent, vice-admin, team-chat or operational admin features.

## Change and deployment safety

Do not overwrite live data, drop historical schemas or remove applied migration files without a dependency audit. Additive migrations and code changes should be verified before deployment. GitHub changes do not deploy Cloudflare Workers or configure dashboard bindings/secrets. Remove old Cloudflare Worker deployments and routes only after the consolidated replacements are live and verified.
