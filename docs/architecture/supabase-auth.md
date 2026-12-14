# Supabase Auth and application identity

Supabase Auth is CenPaya's only identity provider. Supabase PostgreSQL is the only application database.

## Browser flow

1. The app creates one persistent Supabase client in `src/lib/supabaseAuth.ts`.
2. Sign-up, email/password login, Google OAuth, email OTP verification, password recovery and session refresh are handled by Supabase Auth.
3. The Supabase access token is sent as a Bearer token to Supabase Data API, Edge Functions or the public `cenpaya-app` Worker. The App Worker routes authentication to `cenpaya-auth` and financial operations to `cenpaya-supabase` through private service bindings.
4. The `public.users` profile row uses the Supabase Auth UUID. Profile reads and updates use the authenticated Supabase client and RLS.
5. Authorization identity is derived from the verified Supabase session. Never trust a browser-supplied ID.

## API client

The frontend API client lives in `src/lib/supabaseApi.ts`. It uses the Supabase Auth access token and sends requests to the configured App Worker URL. It does not create a separate identity provider or database session authority.

## Configuration

Set:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_CENPAYA_GATEWAY_URL` for all browser-to-App Worker API traffic (legacy variable name)

Never expose `service_role`, provider secrets, webhook secrets or Worker-only credentials to the browser.
