# Retired D1 utility Worker

**Retired. Do not deploy.** CenPaya uses Supabase Postgres as its only application database. This legacy worker previously exposed a limited D1-backed content API and is intentionally disabled.

The Worker now returns HTTP 410 for every request. It does not access a D1 binding, Supabase key, or user data. Keep this stub only so an accidental old deployment fails closed with a clear response.

All persistent application data must use Supabase Auth, RLS, Postgres and approved RPCs/Edge Functions.