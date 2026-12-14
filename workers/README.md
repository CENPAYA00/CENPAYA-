# CenPaya backend — exactly three deployable Cloudflare Workers

Only these three directories are deployment targets:

1. **cenpaya-app** — the sole public entry point for the frontend and all application APIs. It hosts social, posts, feed, chat, marketplace, media/video, AI, admin/moderation, staff workspace, cache and application background jobs.
2. **cenpaya-auth** — private authentication service for Supabase Auth session exchange, email verification, SMS verification, password reset and provider delivery.
3. **cenpaya-supabase** — private Financial service and sole owner of wallet balances, ledger, payments, subscriptions, referrals/rewards/withdrawals, boost charges/campaigns, financial configuration and settlement.

## App Worker modules

All application domain modules live under `cenpaya-app/modules` and are bundled into the App Worker:

- `modules/commerce`: marketplace and escrow orchestration
- `modules/social`: profiles, social, feed and chat
- `modules/platform`: admin, AI, cache, control, jobs and media storage

These are source modules, not standalone Workers. There is no separate Gateway, Commerce, Social, Platform or Escrow deployment.

## Architecture constraints

- Supabase PostgreSQL and Supabase Auth remain the only application database and identity source; no D1.
- The browser talks only to `cenpaya-app`. Auth and Financial are private Service Binding targets.
- All financial operations are owned by `cenpaya-supabase`. The App Worker can orchestrate an order but cannot mutate balances, issue rewards, charge boosts or settle funds.
- Tigris is primary video storage and Backblaze B2 is backup. Preserve the server-enforced 180-second video duration cap.
- Preserve all existing posts, feed, chat, marketplace, admin, moderation, staff and support functionality.
- The App Worker owns the consolidated four-hour application maintenance schedule. Financial database maintenance remains on the Financial Worker schedule.
- Cloudflare production cutover is separate from GitHub source changes. Keep the old deployed Workers available until the new App, Auth and Financial Workers are deployed and smoke-tested; then remove the retired deployments and their public routes in Cloudflare.
