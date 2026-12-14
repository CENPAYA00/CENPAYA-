# cenpaya-auth

**Responsibility:** Identity verification, password recovery, code validation, session security, and email/SMS provider delivery.

## Included features

- Email signup verification codes sent directly through configured email providers; Supabase Auth email OTP delivery is not used.
- SMS verification codes sent through configured SMS providers.
- Password-reset codes sent by email, verified by this Worker, then applied through the trusted Supabase Auth Admin API.
- Cryptographically random six-digit codes. Only keyed hashes are stored in the private Supabase challenge ledger.
- Codes expire after five minutes, are single-use, and allow at most five failed attempts per challenge. Issuing a replacement invalidates the previous code.
- Per-address/account and per-IP send/verification rate limits.
- Session exchange, validation and logout/revocation using Supabase as the identity source and Supabase PostgreSQL as the session record store.
- Provider credentials are read only from Cloudflare Worker secrets/variables.

## Provider configuration

Configure credentials in the Cloudflare `cenpaya-auth` Worker dashboard. Never put secrets in GitHub or frontend `VITE_*` variables.

| Provider | Cloudflare secret/variable | Purpose |
| --- | --- | --- |
| Supabase | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Validate identity, use trusted Auth Admin API and access private verification RPCs |
| OTP | `OTP_PEPPER` | Secret key used to hash verification codes |
| Resend | `RESEND_API_KEY`, `RESEND_FROM` | Primary email delivery |
| Brevo | `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, optional `BREVO_FROM_NAME` | Email fallback |
| SMSPro | `SMSPRO_API_KEY`, `SMSPRO_SENDER_ID` | Cameroon SMS primary |
| Zomloa | `ZOMLOA_API_KEY`, optional `ZOMLOA_SENDER_ID` | Cameroon SMS fallback |
| Termii | `TERMII_API_KEY`, `TERMII_SENDER_ID`, optional `TERMII_BASE_URL` | Other configured CEMAC SMS primary |
| eSMS Africa | `ESMS_AFRICA_API_KEY`, `ESMS_AFRICA_SEND_URL`, optional `ESMS_AFRICA_SENDER_ID` | SMS fallback |

At least one email provider and one SMS provider must be configured. Provider acceptance confirms submission, not final handset delivery.

## Routes

- `POST /api/auth/verification/email/signup`
- `POST /api/auth/verification/email/resend`
- `POST /api/auth/verification/email/verify`
- `POST /api/auth/verification/password/reset/send`
- `POST /api/auth/verification/password/reset/resend`
- `POST /api/auth/verification/password/reset/verify`
- `POST /api/auth/verification/phone/send` — requires a signed-in user.
- `POST /api/auth/verification/phone/verify` — requires a signed-in user.
- `POST /api/session/exchange`
- `POST /api/session/logout`

## Security and database requirements

- Supabase Auth remains the identity and password authority. This Worker does not store passwords.
- Verification challenge storage and RPCs must be private and service-role-only. Do not grant browser roles access to the challenge ledger.
- Keep `OTP_PEPPER` stable and private. Rotating it invalidates outstanding codes.
- Do not log OTP values, passwords, access tokens, service-role keys, or provider credentials.
- Keep provider keys only in Cloudflare Worker secrets/variables.
- Apply the matching Supabase migration for the private challenge ledger and its atomic issue/verify/user-lookup RPCs before enabling verification.
- This repository change does not configure Cloudflare secrets or deploy the Worker.
