# API contract inventory (initial)

These are **source-code observations**, not verified production behavior. Fill in handler, auth and observed response before changing routes.

| Feature | Method/path or operation | Expected owner | Verification needed |
| --- | --- | --- | --- |
| Gateway health | GET `/health` | `cenpaya-app` | Check deployed URL; health alone does not prove dependencies work |
| Session exchange | POST `/api/session/exchange` | `cenpaya-auth` via `AUTH` | Verify Supabase token, exchange and 401 behavior |
| Home feed | GET `/api/feed` | App social handler | Check auth, response shape and actual frontend URL |
| Post creation | POST `/api/posts` | Direct Supabase per routing exclusion | Verify frontend does NOT call gateway path |
| Marketplace categories | GET `/api/market/categories` | Direct Supabase per routing exclusion | Verify frontend does NOT call gateway path |
| Marketplace creation | POST `/api/market/listings` | Direct Supabase per routing exclusion | Verify frontend does NOT call gateway path |
| Country admin | GET `/api/v1/admin/regions` | App control plane | Verify role checks and downstream handler |
| Country admin write | POST `/api/v1/admin/rpc/admin_update_region` | App control plane | Verify authorized RPC and persistence |
| Boost | POST `/api/v1/boosts` | Private financial service | Verify tier, wallet settlement, idempotency, response |
| Avatar | Supabase Storage `avatars` + RPC `set_my_avatar` | Supabase | Verify persisted profile URL, not just upload success |
| AI | `/api/ai/*` | App AI handler | Verify credentials, provider response and failure states |
| Wallet | `/api/v1/*` financial paths | Private financial service | Inventory exact paths; never write live financial data in tests |

## Evidence to collect per row

- Frontend component and function, method and path
- Runtime request URL, HTTP status, sanitized response body, correlation ID
- Worker handler and authorization checks
- Required binding/secret names (never secret values)
- Database RPC/table and RLS policy
- Success and failure integration tests
