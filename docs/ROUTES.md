# Public route ownership

Source of truth: `workers/cenpaya-gateway/src/routes.ts` and route tests in `workers/cenpaya-gateway/tests/routes.test.mjs`. Paths below are mapped from frontend usage in `src/`.

| Worker | Paths |
|---|---|
| cenpaya-auth | `/api/auth/*`, `/api/session/exchange`, `/api/session/logout` |
| cenpaya-chat | `/api/chat/*` (except media/videos), `/api/notifications*`, `/api/push*`, `/internal/notifications/{events,deliver}` |
| cenpaya-feed | `/api/feed*`, `/api/me/feed-interests` |
| cenpaya-social | `/api/me*` (except feed-interests/media), `/api/profiles*`, `/api/posts*` (reads), `/api/saved*`, `/api/legal*`, `/api/countries`, `/api/app-settings*`, `/api/groups*`, `/api/reports`, `/api/report-reasons`, `/api/support*`, `/api/staff/profile`, `/api/staff/tickets*`, `/api/config*` |
| cenpaya-marketplace | `/api/market/*` (except media and AI indicator), `/api/marketplace*`, `/api/listings*`, `/api/listing*`, `/api/products*`, `POST /api/posts`, `/internal/v1/marketplace/order-events` |
| cenpaya-storage | `/api/reels`, `/api/videos*`, `/api/video-assets*`, `/api/media*`, `/api/chat/media`, `/api/chat/videos*`, `/api/market/media`, `/api/me/media`, `/api/posts/media` |
| cenpaya-ai | `/api/ai*`, `/api/search`, `/api/market/listings/:id/ai-indicator` |
| cenpaya-admin | `/api/admin*`, `/api/team*`, `/api/moderation*`, `/api/staff/tasks*` |
| cenpaya-control | `/api/v1/admin/*` (escrow admin -> Escrow, moderation flags -> Admin, rest -> Financial), `/api/control/*` |
| cenpaya-growth | `/api/v1/boosts*`, `/api/v1/subscriptions*`, `/api/v1/referrals`, `/api/v1/me/referrals` |
| cenpaya-escrow | `/api/v1/orders*`, `/api/v1/service-orders*`, `/api/v1/escrow*`, `/api/v1/checkout/service-orders`, `/api/v1/me/disputes/active-count` |
| cenpaya-supabase-worker (financial) | remaining `/api/v1/*` (wallet, ledger, checkout, payments, me/profile, payment preferences, staff invitations) |
| cenpaya-jobs | private cron only |
| cenpaya-cache | private, called by other Workers |
| legacy `cenpaya-api` | unmatched paths only while `LEGACY_FALLBACK` is not `off`; each fallback is logged |
