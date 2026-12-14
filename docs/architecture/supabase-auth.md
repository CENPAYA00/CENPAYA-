# Supabase Auth and application identity

Supabase Auth is CenPaya's only identity provider. Supabase PostgreSQL is the only application database.

## Browser flow

1. The app creates one persistent Supabase client in `src/lib/supabaseAuth.ts`.
2. Sign-up, email/password login, Google OAuth, email OTP verification, password recovery and session refresh are handled by Supabase Auth.
3. Non-financial application data is read and changed through the authenticated Supabase client, Supabase Data API, safe RPCs and RLS. Worker-owned features use the public `cenpaya-app` Worker, which forwards authentication and financial requests to private service bindings.
4. The `public.users` profile row uses the Supabase Auth UUID. Profile reads and updates use the authenticated Supabase client and RLS.
5. Authorization identity is derived from the verified Supabase session. Never trust a browser-supplied ID.

## API client

The frontend Worker API client lives in `src/lib/supabaseApi.ts`. It uses the Supabase Auth access token and sends Worker-owned requests to the configured `cenpaya-app` URL. Direct database requests use the persistent Supabase client in `src/lib/supabase.ts`.

## Configuration

Set:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_CENPAYA_GATEWAY_URL` to the public `cenpaya-app` Worker for browser-to-Worker API traffic

Never expose `service_role`, provider secrets, webhook secrets or Worker-only credentials to the browser.
