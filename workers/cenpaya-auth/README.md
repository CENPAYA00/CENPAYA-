# cenpaya-auth

**Responsibility:** Supabase Auth integration, session exchange, identity verification and auth-adjacent API endpoints.

**Existing source to extract:** `api-worker/src/supabase-auth.ts`, `api-worker/src/auth.ts`, `api-worker/src/sessions.ts`, shared DB/auth contracts from `api-worker/src/supabase-db.ts`; identity/JWT helpers in `worker/src/identity.ts` and `worker/src/jwt.ts` only where needed.

**Compatibility:** Preserve Supabase Auth as the sole identity provider and retain current token/session semantics. Do not introduce a second user store or D1 auth. The current API Worker remains active until gateway cutover is verified.
