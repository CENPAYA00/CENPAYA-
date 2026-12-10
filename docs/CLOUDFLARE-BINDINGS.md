# Cloudflare bindings and secrets per Worker

GitHub does not configure Cloudflare. Declare bindings in each `wrangler.toml` or set them in the dashboard, and keep both in sync: a `wrangler deploy` can replace dashboard-only bindings with what the file declares. Commented templates are examples only; replace placeholders with actual resource names and IDs before deployment.

| Worker | R2 `MEDIA_BUCKET` | KV `CACHE` | Service bindings | Secrets / vars used by the code |
|---|---|---|---|---|
| gateway | – | – | AUTH SOCIAL CHAT MARKETPLACE STORAGE AI ADMIN CONTROL FINANCIAL GROWTH ESCROW FEED (+ API_CORE legacy, optional) | ALLOWED_ORIGINS, RATE_LIMITER binding, LEGACY_FALLBACK |
| auth | – | optional | – | SUPABASE_URL/ANON/SERVICE_ROLE, OTP_PEPPER, RESEND_API_KEY+RESEND_FROM, BREVO_API_KEY+BREVO_FROM_EMAIL(+NAME), SMSPRO_API_KEY+SMSPRO_SENDER_ID, ZOMLOA_API_KEY(+SENDER_ID), TERMII_API_KEY+TERMII_SENDER_ID(+TERMII_BASE_URL), ESMS_AFRICA_API_KEY+ESMS_AFRICA_SEND_URL(+SENDER_ID) |
| social | optional | optional | CENPAYA_API -> cenpaya-ai | SUPABASE_*, VIDEO_PROCESSOR_TOKEN |
| chat | – | optional | – | SUPABASE_*, INTERNAL_CALL_SECRET, RESEND_API_KEY, RESEND_FROM |
| feed | – | optional | – | SUPABASE_* |
| marketplace | optional | optional | – | SUPABASE_*, MEDIA_URL_SIGNING_SECRET, INTERNAL_CALL_SECRET |
| storage | optional | optional | – | SUPABASE_*, MEDIA_URL_SIGNING_SECRET, GEMINI_API_KEY, VIDEO_PROCESSOR_URL, VIDEO_PROCESSOR_TOKEN |
| ai | optional | optional | AI (Workers AI) | SUPABASE_*, GEMINI_API_KEY, SUPABASE_AI_HMAC_SECRET, AI_SEARCH_NAME, SUPABASE_AI_READ_URL |
| admin | optional | optional | – | SUPABASE_*, GEMINI_API_KEY, VIDEO_PROCESSOR_* |
| control | – | – | FINANCIAL ADMIN ESCROW | – |
| growth | – | optional | FINANCIAL | SUPABASE_* |
| escrow | – | optional | FINANCIAL | SUPABASE_*, ESCROW_INTERNAL_SECRET |
| jobs | optional | optional | ESCROW, CHAT | SUPABASE_*, ESCROW_INTERNAL_SECRET, INTERNAL_CALL_SECRET |
| cache | – | optional | – | INTERNAL_CALL_SECRET |
| supabase (financial) | – | optional | – | its own README (payment/JWT secrets) |

`ESCROW_INTERNAL_SECRET` must be identical on jobs, escrow and the financial Worker. `INTERNAL_CALL_SECRET` must be identical on Jobs and Chat, and on any trusted server that calls `/internal/notifications/events`. Never put these secrets in frontend code or commit them to GitHub.
