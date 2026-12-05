# Sign-up and login with Supabase Auth

Supabase Auth proves who a person is. D1 keeps profile, social and marketplace data and issues the
short session token that both Workers use.

## Flow

1. The app signs in with `supabase.auth` (`src/lib/supabaseAuth.ts`): email + password, Google, 6-digit email
   code, password reset. The Supabase session is stored in the browser (no cross-site cookie).
2. The app sends the Supabase access token to `POST /api/session/exchange` on the D1 Worker
   (`d1-worker/src/supabase-auth.ts`). The Worker asks Supabase (`/auth/v1/user`) to validate it, finds the D1 user
   with the **same id** (or creates it from the Supabase profile on first sign-in) and returns a 15-minute D1 session
   token (64 hex characters) in the JSON body.
3. Every D1 route, and the Supabase Worker through the `D1_IDENTITY` binding, keep using that D1 session token exactly
   as before. The Supabase Worker never receives the (long) Supabase token.
4. The app renews the D1 session shortly before it expires and on any `401`.

Safety rules: a D1 profile that has the same email but a different id is refused (HTTP 409), never merged,
because money and RLS are keyed by the id. Banned or inactive accounts get no session.
Old routes `/api/auth/*` on the D1 Worker answer `410 Sign-in moved to Supabase`.

## Settings

Supabase Dashboard > Authentication (or `supabase config push` with `supabase/config.toml`):

- Site URL `https://cenpaya.pages.dev`; redirect URL `https://cenpaya.pages.dev/**`.
- Providers > Google: client id and secret; add Supabase's callback (`https://<project>.supabase.co/auth/v1/callback`)
  to the Google OAuth client.
- SMTP: Brevo (`smtp-relay.brevo.com`, port 587) with a sender verified in Brevo.
- Email templates "Confirm signup" and "Reset password" must contain `{{ .Token }}`.
- Rate Limits: the email-per-hour limit and the per-IP sign-in limits are configurable once custom SMTP is set;
  raise them if many users share one mobile IP.

D1 Worker (`cenpaya-api`): variable `SUPABASE_URL`, secret/variable `SUPABASE_ANON_KEY`, `ALLOWED_ORIGINS` and
`FRONTEND_URL` set to the app origin, plus the existing `D1_INTERNAL_CALL_SECRET` and `D1_TO_SUPABASE_HMAC_SECRET`.
The `OTP_DELIVERY` binding and the Google/OTP secrets are no longer used by this Worker.

App (Pages build variables): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_D1_API_URL` (the D1 Worker URL).

Supabase Worker (`worker/wrangler.toml`): `D1_IDENTITY` service must be `cenpaya-api`, the deployed D1 Worker name.

## Existing accounts

Sign-in accounts already in Supabase keep their passwords. D1 users whose id matches a Supabase account work at once.
Seed or test D1 users without a Supabase account cannot sign in until they are created in Supabase.

## Chat, groups and maintenance (Supabase)

- Chat lives in Supabase: `chat_threads`, `chat_thread_members`, `chat_messages` (numbered per thread with `seq`, safe resend via `client_msg_id`).
- Disappearing messages: off, 24 hours, 7, 21, 40 or 90 days. The database stamps `disappears_at`; `purge_expired_chat_messages` runs every 10 minutes and queues the R2 files in `media_deletion_queue`.
- Groups (chat only): owner, admins, members; up to 1024; admins add/remove people and change settings (RPCs `create_chat_group`, `add_group_members`, `remove_group_member`, `set_group_admin`, `update_group_info`, `set_group_permissions`, `set_chat_disappearing`, `leave_chat`). Direct chats: `get_or_create_direct_chat`.
- The Worker cron (`src/supabase-maintenance.ts`) clears KV keys from `cache_invalidation_outbox` and deletes R2 files from `media_deletion_queue`. It needs the secret `SUPABASE_SERVICE_ROLE_KEY` on `cenpaya-api`; never put that key in the app.
- The app deletes downloaded media after 60 days with `src/lib/chatMediaCache.ts` and fetches it again from R2 on tap.
