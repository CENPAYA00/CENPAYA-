# cenpaya-auth

**Responsibility:** CenPaya's identity gateway and independent email/SMS verification engine. Supabase remains the only identity database and password/session authority; Supabase Auth OTP generation, sending and verification are not used.

## Independent verification design

- The Worker creates cryptographically random six-digit OTPs and stores only keyed hashes in the private Supabase challenge table.
- Codes expire after 5 minutes, are single-use, and allow at most 5 failed attempts. New codes invalidate previous codes for that user and purpose.
- Challenge RPCs and table access are service-role only. No OTP or provider secret is returned to the browser or written to logs.
- Per-address/account send and verify throttles are applied through the shared rate limiter.
- Email signup accounts are created through the Supabase Auth Admin API with email confirmation disabled. The Worker sends the confirmation code directly through Resend (primary) and Brevo (fallback). After a valid code, it uses the Admin API to confirm the email.
- Password recovery codes are also generated, stored, sent and verified by this Worker; after a valid code, the Worker updates the password through the trusted Auth Admin API. Responses do not reveal whether an email has an account.
- SMS uses SMSPro (primary) and Zomloa (fallback). After a valid code, the Worker confirms the phone in Supabase Auth and updates the public profile.
- Email remains the primary required verification channel for signup/login. Password login is available only after the email is confirmed. Email verification returns the user to the login screen; it does not create an implicit browser session.
- Phone verification requires an authenticated account and the database-controlled SMS eligibility/global switch. A pending phone number is not confirmed until its OTP is successfully checked.
- Google/OAuth identity flows and password/session issuance remain with Supabase Auth. Existing CenPaya API sessions continue to be issued by this Worker after a valid Supabase session is presented.

## Required Cloudflare secrets and variables

Set these in the `cenpaya-auth` Worker dashboard. Do not put values in GitHub or share them in chat.

| Name | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL (already in Worker vars) |
| `SUPABASE_ANON_KEY` | Validate existing user JWTs and read caller-scoped eligibility |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted Auth Admin API and private OTP RPC access |
| `OTP_PEPPER` | Long random secret used to hash OTPs; keep stable and private |
| `RESEND_API_KEY`, `RESEND_FROM` | Primary email delivery |
| `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, optional `BREVO_FROM_NAME` | Email fallback |
| `SMSPRO_API_KEY`, `SMSPRO_SENDER_ID` | Primary SMS delivery |
| `ZOMLOA_API_KEY`, optional `ZOMLOA_SENDER_ID` | SMS fallback |

At least one email provider and one SMS provider must be configured. For production resilience, configure both providers in each channel. Sender IDs must be approved by the provider/operator. Provider failure triggers the configured fallback; a provider accepting a message is treated as successful acceptance, not proof of handset delivery.

## Verification routes

- `POST /api/auth/verification/email/signup` — creates an unconfirmed Supabase Auth user and sends an independent email OTP.
- `POST /api/auth/verification/email/resend` — invalidates the previous challenge and sends a new code.
- `POST /api/auth/verification/email/verify` — checks the OTP and confirms the Auth email through the trusted Admin API.
- `POST /api/auth/verification/password/reset/send` — sends an independent password recovery code without exposing account existence.
- `POST /api/auth/verification/password/reset/resend` — invalidates the prior code and sends a replacement.
- `POST /api/auth/verification/password/reset/verify` — checks the recovery code and changes the password through the trusted Admin API.
- `GET /api/auth/verification/phone/eligibility` — returns the authenticated user's SMS eligibility.
- `POST /api/auth/verification/phone/send` — checks eligibility and sends an independent SMS OTP.
- `POST /api/auth/verification/phone/verify` — verifies the OTP, then confirms the phone through the trusted Admin API.
- `GET/POST /api/auth/sms-admin/settings` — Owner/Super Admin-only global SMS switch.

## SMS eligibility

SMS is available when at least one of these conditions is met:

1. The user has an active paid subscription membership backed by a successful payment.
2. The user qualifies for the existing marketplace Trust Rating Badge.
3. The account is at least 365 days old and has completed 52 consecutive account-anchored weeks, with at least one recorded meaningful action in every week. Qualifying actions include publishing a post/listing, sending a substantive chat or marketplace message, commenting, placing an order, submitting a review, or sharing a post. Reactions, follows, favorites, logins, passive browsing, profile reads and page views do not count. A missed week breaks the continuous 52-week qualification. Historical qualification is only granted where verifiable event records exist.

The database is authoritative for eligibility and the global switch. Only the Owner or Super Admin can change the switch. If SMS is not eligible or globally disabled, the Worker rejects the send request before contacting either SMS provider. Email verification is unaffected.

## Database migration

Apply `supabase/migrations/<migration-for-cenpaya-auth-owned-otp>.sql` to create the private challenge ledger and service-role-only atomic RPCs. The challenge table has RLS enabled and no browser-role grants. Never expose it through the Data API.

## Security and operations

- Never configure provider secrets in frontend `VITE_*` variables.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or `OTP_PEPPER`.
- Do not disable email confirmation in Supabase Auth globally; the Worker creates unconfirmed users and confirms them only after validating the independent OTP.
- Keep the OTP pepper stable. Rotating it invalidates outstanding codes; rotate deliberately.
- Provider credentials, Sender IDs and account balances are configured by the owner in Cloudflare/provider dashboards. This code change does not deploy the Worker or configure secrets.
