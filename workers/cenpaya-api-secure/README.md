# CenPaya server-only utility API

This is an isolated, token-authenticated Worker for trusted server-to-server utility calls. It is **not** the browser-facing D1 Worker and is **not** the Supabase financial/admin Worker.

## Why it is separate

- The existing D1 Worker remains authoritative for user identity, login, OTP, sessions, profiles and general application data.
- The existing Supabase Worker remains responsible for financial operations and the administrative control plane.
- This Worker does not proxy Supabase, does not implement login, and does not replace either existing Worker.
- There is no frontend integration or public browser token. Do not add `API_SERVICE_TOKEN` to `VITE_*` variables.

## Security boundaries

Every data route requires the `Authorization: Bearer <API_SERVICE_TOKEN>` header. The secret must be at least 32 characters and is checked in constant time. Missing/short secrets fail closed.

The D1 generic endpoint is restricted to the allow-listed content/marketplace tables in `index.mjs`. It deliberately excludes user identity, sessions, OTP, notification devices, private chat, support tickets, wallet/transaction and other financial tables. SQL values are parameterized; table and column identifiers are derived only from allow-lists or D1 schema metadata. Request bodies, pagination and media uploads are capped.

Unauthenticated media reads are limited to object keys under `public/`. Private reads and all media writes require the service token. CORS reflects only the exact `ALLOWED_ORIGIN`; server-to-server callers do not need browser CORS.

## Required Cloudflare bindings and secrets

Configure these in the Worker settings before deploying:

- D1 binding: `DB` → the intended CenPaya D1 database.
- Secret: `API_SERVICE_TOKEN` → a newly generated random secret of at least 32 characters.
- Optional R2 binding: `MEDIA_BUCKET` → the intended media bucket, only if media routes are needed.
- Optional variable: `ALLOWED_ORIGIN` → one exact trusted origin; leave unset if there is no browser caller.

Do not reuse the D1 session-signing secret, Supabase service-role key, or any existing browser key as `API_SERVICE_TOKEN`.

## Deployment caution

The repository does not contain the live Cloudflare account's binding IDs, existing Worker configuration, or deployment credentials. Therefore this source is added and tested, but it is **not automatically deployed** and must not be used to overwrite the D1 or Supabase Workers. Before deploying, confirm the actual legacy `cenpaya-api` consumers and migrate only trusted server-to-server callers. If there are no such callers, do not deploy this Worker; keep it dormant or omit it.

## Tests

From this directory run:

```sh
npm test
```
