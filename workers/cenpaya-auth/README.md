# cenpaya-auth

**Responsibility:** The single CenPaya verification and identity gateway for email and phone/SMS OTP, plus Supabase Auth session exchange.

## Verification flows

- Email signup confirmation, resend and code verification. Email remains the primary verification channel for signup and login.
- Phone-number change verification by SMS, resend and code verification.
- Both channels proxy Supabase Auth OTPs; this Worker never creates, stores or logs OTP codes.
- Auth endpoints apply per-identity rate limits and require an authenticated Supabase JWT for phone changes.
- Successful verification synchronizes the public `users` verification flags.

## SMS eligibility

The Worker checks the signed-in user's eligibility through the Supabase RPC `sms_unlock_status` before requesting a phone-change OTP. The database is authoritative; the client cannot supply or override eligibility.

SMS is available when at least one of these conditions is met:

1. The user has an active paid subscription membership backed by a successful payment.
2. The user qualifies for the existing marketplace Trust Rating Badge.
3. The account is at least 365 days old and has completed 52 consecutive account-anchored weeks, with at least one recorded meaningful action in every week. Qualifying actions include publishing a post/listing, sending a substantive chat or marketplace message, commenting, placing an order, submitting a review, or sharing a post. Reactions, follows, favorites, logins, passive browsing, profile reads and page views do not count. A missed week breaks the continuous 52-week qualification. Historical qualification is only granted where verifiable event records exist.

The global `sms_verification_enabled` setting is enabled by default. Only the Owner or Super Admin can change it through the Auth Worker SMS administration endpoints. The database verifies this role and audits every change. If the user is not eligible, or SMS is globally disabled, the Worker rejects the send request before calling Supabase Auth. Email signup and login verification are unaffected.

- `GET /api/auth/verification/phone/eligibility` returns the authenticated user's current eligibility, including the completed-week count and missing weeks.
- `GET /api/auth/sms-admin/settings` returns the global SMS switch to the Owner or Super Admin.
- `POST /api/auth/sms-admin/settings` changes the global SMS switch; the database rejects all other roles.
- `POST /api/auth/verification/phone/send` enforces eligibility server-side before requesting the SMS OTP.
- Phone OTP verification remains a Supabase Auth operation; this Worker does not store OTPs.

## Provider requirements

- Keep `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` configured as Worker vars/secrets as appropriate. Never commit service-role credentials.
- Enable Phone Auth in Supabase Auth and configure a supported SMS provider before phone OTP can deliver.
- Email confirmation uses the Supabase Auth email template/SMTP configuration.
- `cenpaya-api` forwards verification routes to this Worker for clients using either the Gateway URL or API Worker URL.

Supabase Auth remains the only identity authority. Do not introduce a second OTP store, password store, or D1 authentication system.
