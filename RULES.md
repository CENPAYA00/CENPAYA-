# CenPaya Editing Rules

## 1. Protect existing work
- Keep existing routes, pages, components, hooks, types, migrations and assets unless a change is necessary and reviewed.
- Never overwrite migration history or commit database exports, user rows, secrets or personal records.
- Keep generated build output out of source control.

## 2. Single backend source of truth
- Supabase Postgres is the only application database.
- Supabase Auth is the only identity provider.
- All persistent domains (profiles, social, chat, marketplace, finance, referrals, subscriptions, notifications and administration) must use Supabase.
- Cloudflare Workers/Edge Functions may provide transport, media, scheduled jobs and trusted integrations, but any relational data they read or write must be in Supabase.
- Do not add D1 bindings, D1 SQL, D1 sessions, D1 migrations, D1 sync, or a second database.
- `d1_import` and `archive_demo` schemas are historical retention only. Never use them at runtime.
- `archive/d1-legacy/` is documentation/reference only.
- Legacy `d1*` frontend exports are compatibility names only; their implementation must remain Supabase-backed. New code should use canonical Supabase exports.

## 3. Authentication and security
- Derive the current user from the verified Supabase Auth session.
- Use RLS for browser access and owner-scoped predicates based on `auth.uid()`.
- Gate admin operations using trusted database roles/permissions, never user-editable metadata.
- Verify Supabase JWTs in server-side gateways and derive the actor ID from the verified claims.
- Never trust a browser-supplied user ID for authorization.
- Never expose service-role/secret keys in frontend code or `VITE_*` variables.
- Keep authenticated responses out of service-worker caches.

## 4. Build and verification
- Run `npm run build` after frontend changes.
- Run affected tests and `npm run dup-check` when practical.
- If local execution is unavailable, rely on CI and state what has not been verified. Never claim a build passed without evidence.

## 5. Maintainability
- Prefer typed Supabase queries/RPCs and shared API helpers.
- Avoid duplicate API logic, unnecessary dependencies, unsafe type assertions and unexplained magic values.
- Keep TypeScript strict and preserve established project conventions.

## 6. Migrations
- Supabase migrations are the only active database migration stream.
- Inspect the live schema and migration history before preparing a migration.
- Do not apply production database changes unless explicitly requested.
- Never add D1 migration files or replay historical D1 migrations.
