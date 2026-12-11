# Public route ownership

Source of truth: `workers/cenpaya-gateway/src/routes.ts` and its route tests. The Gateway is the only public entry point; the five target services below are private Service Binding targets.

| Worker | Route ownership |
|---|---|
| `cenpaya-auth` | `/api/auth/*`, `/api/session/*` |
| `cenpaya-social` | `/api/chat/*` (except media/video), `/api/notifications*`, `/api/push*`, `/api/feed*`, `/api/me/feed-interests`, profiles, posts (reads), follows, community, groups, saved items, legal, support and social staff routes |
| `cenpaya-commerce` | Marketplace/listings/products, `POST /api/posts`, referrals, boosts, subscriptions, ads, product/service orders, escrow request orchestration, `/internal/v1/marketplace/order-events` |
| `cenpaya-platform` | Media uploads/downloads, videos/reels, AI assistant/search/indicators, admin/moderation/team/control-plane routes, private cache operations and scheduled platform jobs |
| `cenpaya-supabase` (Financial) | Remaining `/api/v1/*` financial APIs: wallet, ledger, checkout, payment methods, payment provider operations, financial profile and staff financial permissions |
| unmatched paths | JSON 404 from `cenpaya-gateway`; no legacy API fallback |

## Cross-domain ownership

- Marketplace listing creation remains in Commerce, but media objects are stored in the shared R2 bucket and signed media URLs are validated by the media helpers.
- Financial remains the sole authority for wallet balances, ledger entries, payment authorization and escrow settlement.
- Commerce routes escrow requests to the existing escrow orchestration code; it never settles funds itself.
- Platform owns moderation processing, video processing queues, notification delivery queues, retention, cache invalidation and scheduled maintenance.
- Social owns chat, feed, notifications and community-facing routes after consolidation; chat and feed implementations are bundled from `workers/cenpaya-social/modules/`.
- Internal headers are preserved by Gateway only on the explicitly allow-listed internal event routes.
