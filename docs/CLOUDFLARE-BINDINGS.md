# Cloudflare bindings and secrets for the six-Worker deployment

The six-Worker target uses one public Gateway and five private Services. GitHub does not configure Cloudflare resources. Copy the existing values from the old Workers into the consolidated targets before deploying them. Do not invent resource IDs, bucket names or secret values.

| Worker | Public? | Service Bindings | Resource bindings | Important secrets / vars |
|---|---|---|---|---|
| `cenpaya-gateway` | Yes | AUTH -> `cenpaya-auth`; SOCIAL -> `cenpaya-social`; COMMERCE -> `cenpaya-commerce`; PLATFORM -> `cenpaya-platform`; FINANCIAL -> `cenpaya-supabase` | RATE_LIMITER binding | ALLOWED_ORIGINS |
| `cenpaya-auth` | No | None | Existing optional KV only if used | SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, OTP_PEPPER, RESEND_API_KEY/RESEND_FROM, BREVO_API_KEY/BREVO_FROM_EMAIL, SMSPRO, ZOMLOA, TERMII and ESMS_AFRICA credentials |
| `cenpaya-social` | No | AI_WORKER -> `cenpaya-platform` | Existing R2 `MEDIA_BUCKET`; optional existing KV | SUPABASE keys, MEDIA_URL_SIGNING_SECRET, VIDEO_PROCESSOR_URL, VIDEO_PROCESSOR_TOKEN, RESEND credentials, INTERNAL_CALL_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT |
| `cenpaya-commerce` | No | FINANCIAL -> `cenpaya-supabase` | Same existing R2 `MEDIA_BUCKET` used for marketplace media | SUPABASE keys, MEDIA_URL_SIGNING_SECRET, INTERNAL_CALL_SECRET, ESCROW_INTERNAL_SECRET |
| `cenpaya-platform` | No | FINANCIAL -> `cenpaya-supabase` | Same existing R2 `MEDIA_BUCKET`; existing KV `CACHE`; Workers AI binding `AI` | SUPABASE keys, GEMINI_API_KEY, SUPABASE_AI_HMAC_SECRET, SUPABASE_AI_READ_URL, AI_SEARCH_NAME, MEDIA_URL_SIGNING_SECRET, VIDEO_PROCESSOR_URL, VIDEO_PROCESSOR_TOKEN, INTERNAL_CALL_SECRET, ESCROW_INTERNAL_SECRET, VAPID keys, Resend credentials, UPSTASH_REDIS_REST_URL/TOKEN if enabled |
| `cenpaya-supabase` (Financial) | No | None | Preserve existing bindings, if any | SUPABASE_URL, SUPABASE_ANON_KEY, JWT verification/signing secrets, ESCROW_INTERNAL_SECRET, payment-provider credentials and PAYMENT_ENVIRONMENT |

## Critical resource notes

- The R2 bucket name and KV namespace ID are intentionally not guessed here. Copy the exact existing Cloudflare resource names/IDs from the current working Workers.
- `MEDIA_BUCKET` must refer to the same R2 bucket in Social, Commerce and Platform because the existing code stores and signs media from all three domains.
- `VIDEO_PROCESSOR_URL` must point to the existing HTTPS video processor service. Keep `VIDEO_PROCESSOR_TOKEN` identical on Social and Platform and on the processor host.
- Tigris remains the primary video object store and Backblaze B2 remains the backup. Their storage credentials belong on the separate video processor host, not in frontend code.
- `AI_WORKER` on Social now targets `cenpaya-platform`, where the AI routes and Workers AI binding are consolidated.
- The Financial Worker remains the sole settlement authority. Commerce and Platform use its private Service Binding; they must not write wallet balances directly.
- The old Jobs Worker cron must be disabled when Platform cron processing is activated, or queue processing could run twice. Keep the Social and Financial cron schedules until their maintenance tasks are deliberately migrated.
- Private Workers use `workers_dev = false`. Remove any old custom routes to legacy Workers after the consolidated services pass smoke tests. Only Gateway should retain public access.
- A Wrangler deployment can replace dashboard-only bindings with the configuration in the file. Ensure all required bindings are declared in Wrangler or intentionally retained through the deployment process before running `wrangler deploy`.

Never commit production secrets to GitHub or put them in frontend `VITE_*` variables.
