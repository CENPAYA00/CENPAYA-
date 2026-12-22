# CenPaya architecture

## Single source of truth

Supabase Auth owns authentication and sessions. Supabase PostgreSQL owns every application record, including profiles, staff roles, permissions, marketplace content, support, settings, wallet balances, payments, escrow, orders and audit records.

Cloudflare services are infrastructure around Supabase, not alternate application databases. No Worker may authenticate a user through a second identity system or maintain a separate writable copy of an application profile.

## Three-Worker deployment target

- `cenpaya-app` is the only public entry point. It owns commerce marketplace/listings, profiles, buyer–seller chat, transactional notifications, order/escrow orchestration, listing media, AI, admin/moderation, staff workspace, cache and application scheduled jobs. Social feed/posts, follows, Reels, social saved folders and social notifications are deferred and their API routes are blocked.
- `cenpaya-auth` is private. It owns signup/session exchange, OTP, email/SMS verification, password reset and verification delivery.
- `cenpaya-supabase` is private and is the Financial Worker. It owns wallet, ledger, deposits, withdrawals, payment authorization/provider operations, subscriptions, referral relationships/rewards/withdrawals, boost charges/campaigns, financial settings and escrow settlement.

The App Worker calls Auth and Financial through private Cloudflare Service Bindings. The browser sends all API requests to App; Auth and Financial URLs must never be exposed to browser code.

## Application source modules

The existing domain source modules are retained under the former Commerce, Social and Platform source paths. Only active commerce, profile, chat, media, AI and platform modules are imported by `cenpaya-app`; retired social page and handler modules remain in Git but are not active routes. Those paths are source libraries only: their old Worker entrypoints, Wrangler configs and deployment packages have been removed. They must not be deployed as separate Workers.

## Retired social product surfaces

Social feed/posts, comments/reactions, follows, Reels, social saved folders, coupons and social notifications are deferred from the commerce launch. Frontend paths redirect to Marketplace and the App Worker returns 404 for retired social APIs. Source files and historical data are preserved; no social data or schema is deleted. Seller listing/service boosts remain active commerce functionality.

## Identity and financial security

The Auth Worker verifies Supabase Auth access tokens during signup and session exchange. It issues a short-lived CenPaya API session for application routes, which validate the hashed session token against Supabase-backed `public.user_sessions` and confirm the linked account remains active. The Financial Worker verifies the Supabase Auth bearer directly with Supabase Auth and confirms the same UUID exists in `public.users`. The service-role database adapter is server-only; payment-only privileged RPCs use the Financial Worker's authorization checks and are never exposed to the browser.

Never trust user IDs, roles or permissions in request bodies. Never match or merge users by email or phone. Do not auto-create a profile during authentication.

Financial is the sole authority for wallet balances, ledger writes, payment authorization, provider confirmation, referral monetary rewards/withdrawals, subscription charges, boost charges/campaigns and escrow settlement. App may orchestrate an order but must never independently modify balances or settle funds.

## Email and storage

- Brevo is configured as the Supabase SMTP provider.
- Resend is used by Auth for verification and App for notification delivery.
- R2 (`cenpaya-media`) is the primary App media store for chat attachments, marketplace/listing media, post attachments where enabled, and profile cover images.
- Tigris is the secondary backup for R2 media. App uploads write to R2 first and mirror to Tigris; reads fall back to Tigris if the R2 object is unavailable. Configure `TIGRIS_BUCKET_NAME`, `TIGRIS_ACCESS_KEY_ID`, and `TIGRIS_SECRET_ACCESS_KEY` on `cenpaya-app`; never commit credentials.
- Profile avatars are stored in the Supabase Storage `avatars` bucket only. The App R2 media route rejects avatar uploads.
- The separate video processor uses R2 (`cenpaya-media`) as the primary source/HLS/thumbnail store and mirrors source video, HLS renditions and thumbnails to Tigris as backup. Playback/download falls back to Tigris when an R2 object is missing.
- Videos are available only on marketplace and freelance listings/services, with a strict 1,200-second (20-minute) maximum enforced in the frontend, App upload API and processor. Standalone posts/Reels, chat videos and order-delivery videos are not supported.

## Administration and staff

Super Admin is the sole highest system role. The former Owner role is merged into Super Admin; there is no separate Owner role above or alongside it. Preserve Super Admin financial, user, permissions, security, audit, support and staff-management capabilities. Do not remove general staff, support-agent, vice-admin, team-chat or operational admin features.

## Change and deployment safety

Do not overwrite live data, drop historical schemas or remove applied migration files without a dependency audit. Additive migrations and code changes should be verified before deployment. GitHub changes do not deploy Cloudflare Workers or configure dashboard bindings/secrets. Remove old Cloudflare Worker deployments and routes only after the consolidated replacements are live and verified.
