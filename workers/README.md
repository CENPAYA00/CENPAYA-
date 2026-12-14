# CenPaya backend — exactly three deployable Cloudflare Workers

Only these three directories are deployment targets:

1. **cenpaya-app** — the sole public entry point for the frontend and all application APIs. It hosts social, posts, feed, chat, marketplace, media/video, AI, admin/moderation, staff workspace, cache and application background jobs.
2. **cenpaya-auth** — private authentication service for Supabase Auth session exchange, email verification, SMS verification, password reset and provider delivery.
3. **cenpaya-supabase** — private Financial service and sole owner of wallet balances, ledger, payments, subscriptions, referrals/rewards/withdrawals, boost charges/campaigns, financial configuration and settlement.

## Shared application modules

The existing source modules are retained in their current paths while the App Worker imports them:

- `cenpaya-commerce/modules/marketplace` and `cenpaya-commerce/modules/escrow`
- `cenpaya-social/src`, `cenpaya-social/modules/chat` and `cenpaya-social/modules/feed`
- `cenpaya-platform/modules/admin`, `ai`, `cache`, `control`, `jobs` and `storage`

These paths are source libraries only. They must not be deployed as standalone Workers. The old Gateway, Commerce, Social and Platform Wrangler configurations are retired as part of the three-Worker cutover.

## Architecture constraints

- Supabase PostgreSQL and Supabase Auth remain the only application database and identity source; no D1.
- The browser talks only to `cenpaya-app`. Auth and Financial are private Service Binding targets.
- All financial operations are owned by `cenpaya-supabase`. The App Worker can orchestrate an order but cannot mutate balances, issue rewards, charge boosts or settle funds.
- Tigris is primary video storage and Backblaze B2 is backup. Preserve the server-enforced 180-second video duration cap.
- Preserve all existing posts, feed, chat, marketplace, admin, moderation, staff and support functionality.
- The App Worker owns the consolidated four-hour application maintenance schedule. Financial database maintenance remains on the Financial Worker schedule.
- Cloudflare production cutover is separate from GitHub source changes. Keep the old deployed Workers available until the new App, Auth and Financial Workers are deployed and smoke-tested; then remove the retired deployments and their public routes in Cloudflare.


## Three-Worker ownership (main)

Only these folders are deployable Worker roles:

- `cenpaya-auth`: authentication and verification.
- `cenpaya-supabase`: Supabase-backed data and financial API ownership.
- `cenpaya-app`: application-side chat moderation, offline push delivery, media, AI, admin/moderation operations, and scheduled jobs.

Social/feed and commerce/marketplace are not separate Worker roles. Their data routes are directed to the Supabase service binding. Chat remains in `cenpaya-app`: messages must be checked for blocks, spam, and banned words before persistence; push delivery is sent when the recipient is offline. The `cenpaya-social`, `cenpaya-platform`, and `cenpaya-commerce` directories are legacy source-library locations only, not independently deployed Workers.
