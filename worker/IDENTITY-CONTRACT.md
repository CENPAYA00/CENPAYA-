# CenPaya Supabase Auth identity contract

## Authority

- Supabase Auth is the sole authority for user identity, access tokens, and session validity.
- Supabase PostgreSQL is the sole source of truth for CenPaya profiles, financial records, roles, and financial permissions.
- The browser never supplies a trusted user ID, account role, staff role, or permission.
- The Worker does not authenticate against a second identity database or mint a replacement user JWT.

## Request flow

1. The browser sends its Supabase Auth access token in `Authorization: Bearer <access-token>`.
2. The Worker calls the Supabase Auth `/auth/v1/user` endpoint with the project anon key and bearer token.
3. The Worker takes the UUID only from the verified Auth response.
4. The Worker checks that the same UUID exists in `public.users.id` using the same bearer token and RLS.
5. The Worker passes the verified bearer token to the Supabase client for all user and finance/admin requests.
6. Existing RLS policies and database authorization functions decide what the user may read or change.

## Security requirements

- Missing, expired, revoked, or invalid Supabase access tokens are rejected.
- A valid Auth user without a matching `public.users` profile is rejected; authentication does not auto-provision profiles.
- Never match or merge users by email or phone.
- Never trust request-body user IDs, roles, or permission arrays.
- Financial admin actions must remain protected by existing Supabase permission functions and RLS.
- Payment-worker JWTs are separate, short-lived, server-generated credentials for narrowly scoped payment RPCs only. They are never returned to the browser.
- The Worker has no secondary identity provider, identity assertion, cross-database session lookup, or legacy identity secret.

## Cloudflare configuration

Required:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `CENPAYA_ORIGINS`

Payment-worker signing:
- `SUPABASE_JWT_ALGORITHM`
- `SUPABASE_JWT_SECRET` for HS256, or `SUPABASE_JWT_PRIVATE_JWK` plus optional `SUPABASE_JWT_KID` for RS256/ES256.

Never commit secret values or expose them to the browser.
