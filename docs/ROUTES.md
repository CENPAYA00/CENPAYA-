# Public route ownership

Source of truth: `workers/cenpaya-app/src/routes.ts` and its route tests. `cenpaya-app` is the only public API entry point; Auth and Financial are private Service Binding targets.

| Worker | Route ownership |
|---|---|
| `cenpaya-auth` | `/api/auth/*`, `/api/session/*`; registration/login session exchange, email and SMS verification |
| `cenpaya-supabase` (Financial) | All financial `/api/v1/*` APIs except application-owned order/escrow orchestration: wallet, ledger, checkout, payment methods/providers, subscriptions, referrals/rewards/withdrawals, boosts/campaigns, financial profile and staff financial permissions |
| `cenpaya-app` | Commerce marketplace/listings, profiles, buyer–seller chat, transactional notifications, order/escrow orchestration, listing media, AI, admin/moderation, staff workspace, cache and scheduled application jobs. Retired social APIs return 404. |
| unmatched paths | JSON 404 from `cenpaya-app`; no legacy API fallback |

## Retired product surfaces

Social feed/posts, comments/reactions, follows, Reels, social saved folders, coupons and social notifications are not active launch routes. Their source is retained for future review, but the App Worker blocks their API paths. Listing/service promotion remains commerce functionality and is still routed through Financial.

## Cross-domain ownership

- The browser sends all API traffic to `cenpaya-app`. Auth and Financial Worker URLs are never exposed to the browser.
- Supabase PostgreSQL remains the only application database. Cloudflare KV/R2, Workers AI, Gemini and Redis are supporting infrastructure only.
- `cenpaya-supabase` is the sole authority for wallet balances, ledger entries, payment authorization, subscription payments, referral monetary rewards/withdrawals, boost charges/campaigns and escrow settlement.
- `cenpaya-app` may orchestrate marketplace orders and escrow requests, but it must call Financial for all monetary state transitions. It must never mutate balances or settle funds itself.
- R2 (`cenpaya-media`) is primary video storage and Tigris is the verified backup. Chat and marketplace/freelance listing videos are supported, with a 3-minute maximum enforced by the frontend, App API and processor. Standalone video posts/Reels and order-delivery videos are not supported.
- App background jobs run from the consolidated App Worker; database/financial maintenance remains on the Financial Worker schedule.
- Internal service bindings are used for Auth and Financial calls. Public clients cannot supply trusted internal headers.
