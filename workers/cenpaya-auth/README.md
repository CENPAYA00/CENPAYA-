# cenpaya-auth

**Responsibility:** The single CenPaya verification and identity gateway for email and phone/SMS OTP, plus Supabase Auth session exchange.

## Verification flows

- Email signup confirmation, resend and code verification.
- Phone-number change verification by SMS, resend and code verification.
- Both channels proxy Supabase Auth OTPs; this Worker never creates, stores or logs OTP codes.
- Auth endpoints apply per-identity rate limits and require an authenticated Supabase JWT for phone changes.
- Successful verification synchronizes the public `users` verification flags.

## Provider requirements

- Keep `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` configured as Worker vars/secrets as appropriate. Never commit service-role credentials.
- Enable Phone Auth in Supabase Auth and configure a supported SMS provider before phone OTP can deliver.
- Email confirmation uses the Supabase Auth email template/SMTP configuration.
- `cenpaya-api` forwards verification routes to this Worker for clients using either the Gateway URL or API Worker URL.

Supabase Auth remains the only identity authority. Do not introduce a second OTP store, password store, or D1 authentication system.
