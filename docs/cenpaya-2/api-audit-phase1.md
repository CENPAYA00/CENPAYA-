# API connection audit: first pass

**Scope:** Static review of repository `main` at `eb09c6d67b93e23cd3c64181757d559fff2df5af`, recorded on the isolated `cenpaya-2-foundation` branch. No live requests, deployment, or database writes. Runtime status is **unverified** because Cloudflare read access was denied in an earlier attempt.

## Request transport and authentication

1. `src/lib/supabaseApi.ts`: `supabaseApiRequest` builds all gateway URLs from `VITE_CENPAYA_GATEWAY_URL`. If absent, it uses a relative path. The comment claims a Pages `/api/*` proxy, but that proxy was **not verified**. Production Pages build configuration must be inspected.
2. `supabaseApiRequest` treats `/api/v1/*` and `/api/ads/*` (except `/api/v1/admin*`) as financial and attaches a Supabase Auth JWT. Other app routes attach an exchanged gateway session from `POST /api/session/exchange`. The app Worker forwards `/api/v1/*` to the financial service, except `/api/v1/admin*` which goes to the control plane. Verify the expected token type on each downstream handler.
3. `src/lib/supabaseWorkerApi.ts` defines a second transport: `supabaseWorkerRequest` sends Supabase Auth JWT even to `/api/v1/admin/*`, whereas `supabaseApiRequest` classifies these as app routes and would use a gateway session. This is a **potential inconsistent auth contract**, not proof of failure. Check control module authorization and standardize deliberately.
4. `supabaseApiRequest` catches session exchange errors and returns `null`, then can send an unauthenticated request; this obscures the original exchange error. The API caller must surface actionable session failures.

## Verified frontend -> target map (static)

| Frontend caller | Method/operation | Router selection | Evidence / action |
| --- | --- | --- | --- |
| `src/lib/supabaseApi.ts` | POST `/api/session/exchange` | AUTH | Verify session exchange handler and `AUTH` binding. |
| `src/pages/Home.tsx` | GET `/api/feed?limit=40&scope=...` | SOCIAL | `selectAppTarget` routes `/api/feed` to app social handler. Verify response `data` array and authentication. |
| `src/pages/Home.tsx` | GET `/api/reels?limit=12` | PLATFORM/storage | Verify storage handler response. |
| `src/pages/Home.tsx` | GET `/api/feed/sponsored?limit=3` | SOCIAL | Verify whether social handler implements sponsored path. Errors are caught and only logged. |
| `src/pages/Home.tsx` | POST `/api/v1/boosts/events` | FINANCIAL | Supabase JWT path; event failures are silently ignored. Check finance handler and audit events. |
| `src/pages/Home.tsx` | POST `/api/posts/{id}/share` | SOCIAL | Verify social handler; error is silently swallowed. |
| `src/pages/admin/AdminRegions.tsx` | GET `/api/v1/admin/regions` | PLATFORM/control | Uses `supabaseWorkerRequest` with Supabase JWT. Verify control auth and handler. |
| `src/pages/admin/AdminRegions.tsx` | POST `/api/v1/admin/rpc/admin_update_region` | PLATFORM/control | Verify RPC name, args and authorization. |
| `src/pages/admin/AdminRegions.tsx` | POST `/api/v1/admin/rpc/admin_add_country` | PLATFORM/control | Verify RPC and persistence. |
| `src/components/BoostModal.tsx` | Supabase RPC `list_boost_tiers`, `get_boost_eligibility` | Direct Supabase | Must verify RPC grants and response shape; modal button disabled until tier selected. |
| `src/components/BoostModal.tsx` | POST `/api/v1/boosts` | FINANCIAL | Uses Supabase JWT; verify idempotency and sandbox settlement. Social-post boosts intentionally blocked. |
| `src/lib/profileApi.ts` | Supabase Storage `avatars` upload then RPC `set_my_avatar` | Direct Supabase | If RPC fails but public URL exists, function returns URL; profile persistence not guaranteed. |
| `src/lib/profileApi.ts` | POST `/api/me/media` (cover) | PLATFORM/storage | Verify FormData and storage handler. |
| `src/lib/supabaseApi.ts` | PATCH `/api/me/profile` | SOCIAL | Verify profile handler and permitted fields. |

## Route exclusions that must be audited against actual callers

`workers/cenpaya-app/src/routes.ts` intentionally returns `null` for `POST /api/posts`, `POST /api/market/listings`, `GET /api/market/categories`, `GET /api/market/my-listings`, `GET /api/market/my-services`, post like/save/my-state, and GET/PATCH `/api/v1/me/payment-preferences`. `src/index.ts` returns 404 for `null`. This is not necessarily a bug if the frontend uses direct Supabase for those operations. **Do not remove exclusions until callers and RLS policies are verified.**

## Priority findings

- **P0** Confirm actual production gateway URL and binding availability, without exposing secrets.
- **P0** Trace session exchange and downstream token expectations. Two frontend API helpers use different token choices for admin routes.
- **P0** Verify country admin and wallet financial route handlers before touching any live financial data.
- **P1** Make silent errors visible for sponsored feed, boost event logging and sharing.
- **P1** Require avatar persistence verification; a successful upload alone is insufficient.
- **P1** Test boost RPC grants and plan selection before diagnosing the purchase button.

## Next evidence required

- Deployed Pages build-time environment **names and sanitized URL**, app Worker bindings and deployed version.
- Redacted browser network traces for failing features (method, path, status, response error code; never auth tokens).
- Control/financial/social/storage/AI handler implementation review and matching database migration/RPC review.
- Contract tests covering each route with valid, missing and expired authorization.

## Safety

Do not deploy, merge, change secrets, alter RLS or perform live financial transactions during this audit. Keep existing sidebar navigation and all current user data.
