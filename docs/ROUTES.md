# Public route ownership

Source of truth: `workers/cenpaya-app/src/routes.ts` and its route tests. `cenpaya-app` is the only public API entry point; Auth and Financial are private Service Binding targets.

| Worker | Route ownership |
|---|---|
| `cenpaya-auth` | `/api/auth/*`, `/api/session/*`; registration/login session exchange, email and SMS verification |
| `cenpaya-supabase` (Financial) | All financial `/api/v1/*` APIs except application-owned order/escrow orchestration: wallet, ledger, checkout, payment methods/providers, subscriptions, referrals/rewards/withdrawals, boosts/campaigns, financial profile and staff financial permissions |
| `cenpaya-app` | Social, posts, feed, chat, notifications, profiles, follows, community, marketplace/listings, order/escrow orchestration, media/video, AI, admin/moderation, staff workspace, cache and scheduled application jobs |
| unmatched paths | JSON 404 from `cenpaya-app`; no legacy API fallback |

## Cross-domain ownership

- The browser sends all API traffic to `cenpaya-app`. Auth and Financial Worker URLs are never exposed to the browser.
- Supabase PostgreSQL remains the only application database. Cloudflare KV/R2, Workers AI, Gemini and Redis are supporting infrastructure only.
- `cenpaya-supabase` is the sole authority for wallet balances, ledger entries, payment authorization, subscription payments, referral monetary rewards/withdrawals, boost charges/campaigns and escrow settlement.
- `cenpaya-app` may orchestrate marketplace orders and escrow requests, but it must call Financial for all monetary state transitions. It must never mutate balances or settle funds itself.
- Tigris is primary video storage and Backblaze B2 is backup. The 180-second upload limit remains enforced by the application media pipeline.
- App background jobs run from the consolidated App Worker; database/financial maintenance remains on the Financial Worker schedule.
- Internal service bindings are used for Auth and Financial calls. Public clients cannot supply trusted internal headers.
