# Supabase Auth and application identity

Supabase Auth is CenPaya's only identity provider. Supabase Postgres is the only application database.

## Browser flow
1. The app creates one persistent Supabase client in `src/lib/supabaseAuth.ts`.
2. Sign-up, email/password login, Google OAuth, email OTP verification, password recovery and session refresh are handled by Supabase Auth.
3. The access token is sent as a Bearer token to Supabase Data API/Edge Functions or an approved Cloudflare gateway.
4. The `public.users` profile row uses the Supabase Auth user UUID. The app reads and updates the profile using the authenticated Supabase client and RLS.
5. The user ID used for authorization is derived from the verified Supabase session. Never trust a browser-supplied ID.

## Configuration
Set these public frontend variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (publishable key is preferred where supported; legacy anon key remains compatible)

Optional edge URLs:
- `VITE_CENPAYA_API_URL`: browser-facing API gateway, if deployed.
- `VITE_SUPABASE_WORKER_URL`: trusted Supabase-backed administrative gateway, if deployed.

Never expose `service_role`, secret API keys, webhook HMAC secrets or provider credentials through Vite variables.

## Provider settings
Configure Google OAuth redirect URLs, email templates, SMTP and allowed site URLs in Supabase Auth settings. Phone OTP is available only when a phone provider is configured and the application flow explicitly uses it; do not report phone verification as enabled merely because the UI has a phone field.

## Retired D1 compatibility
The old `d1*` frontend functions are compatibility names only. They use the Supabase session and Supabase-backed API gateway; no D1 token exchange or D1 database is part of the supported login flow. The `d1_import` schema is historical data retained inside Supabase and is not used for authentication or runtime queries.

## Gateway requirements
Any Cloudflare gateway that remains deployed must:
- Validate the Supabase access token with Supabase Auth.
- Derive the actor UUID from the verified token.
- Use Supabase Postgres/RPCs only for persistent data.
- Keep service-role credentials server-side.
- Enforce authorization on every route and never trust user IDs from request bodies.
