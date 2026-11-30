# Sign-up and login with Supabase Auth

Supabase Auth proves who a person is. D1 keeps profile, social and marketplace data and issues the short session token that both Workers use.

## Flow

1. The app signs in with `supabase.auth` (`src/lib/supabaseAuth.ts`): email + password, Google, 6-digit email code, password reset. The Supabase session is stored in the browser (no cross-site cookie).
2. The app sends the Supabase access token to `POST /api/session/exchange` on the D1 Worker (`d1-worker/src/supabase-auth.ts`). The Worker asks Supabase (`/auth/v1/user`) to validate it, finds the D1 user with the **same id** (or creates it from the Supabase profile on first sign-in) and returns a 15-minute D1 session token in the JSON body.
3. Every D1 route, and the Supabase Worker through the `D1_IDENTITY` binding, keep using that D1 session token. The Supabase Worker never receives the long-lived Supabase token.
4. The app renews the D1 session shortly before it expires and on any `401`. Logout revokes the current D1 session and signs out of Supabase.

Safety rules: a D1 profile that has the same email but a different id is refused (HTTP 409), never merged, because money and RLS are keyed by the id. Banned or inactive accounts get no session. Old D1 email/password/Google auth routes return `410 Sign-in moved to Supabase`. The existing D1 phone-verification OTP routes remain available for the phone-verification settings screen only.

## Settings

Supabase Dashboard > Authentication:

- Site URL `https://cenpaya.pages.dev`; redirect URL `https://cenpaya.pages.dev/**`.
- Providers > Google: client id and secret; add Supabase's callback (`https://<project>.supabase.co/auth/v1/callback`) to the Google OAuth client.
- SMTP: Brevo (`smtp-relay.brevo.com`, port 587) with a sender verified in Brevo.
- Email templates "Confirm signup" and "Reset password" must contain `{{ .Token }}` so users receive a 6-digit code.
- Configure appropriate Auth rate limits after custom SMTP is enabled.

D1 Worker (`cenpaya-api`): variable `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ALLOWED_ORIGINS` and `FRONTEND_URL` set to the app origin. Keep the existing internal-call and HMAC secrets required by the Supabase Worker. Do not expose any secret in frontend variables.

App (Cloudflare Pages build variables): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_D1_API_URL` (the deployed D1 Worker URL).

Supabase Worker service binding `D1_IDENTITY` must target the deployed D1 Worker service name `cenpaya-api`. The JWT issuer remains `cenpaya-d1-worker`.

## Existing accounts

Existing Supabase accounts keep their Supabase passwords. The D1 identity bridge requires the Supabase UUID and D1 user UUID to match. If a matching UUID is absent, it creates a minimal D1 profile using Supabase user metadata. If the same email already belongs to a different D1 UUID, sign-in fails closed with HTTP 409; support must reconcile the account IDs before that user can access existing D1-owned data. No accounts are merged by email.
