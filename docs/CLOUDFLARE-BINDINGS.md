# Cloudflare bindings and secrets for the three-Worker deployment

The production target contains exactly three Workers:

- `cenpaya-app`: the only public application/API entry point.
- `cenpaya-auth`: private authentication and verification service.
- `cenpaya-supabase`: private Financial service and sole financial authority.

GitHub cannot configure Cloudflare dashboard resources. Copy the existing values from the retired Workers into the consolidated targets before deploying. Do not invent resource IDs, bucket names or secret values.

| Worker | Public? | Service Bindings | Resource bindings | Important secrets / vars |
|---|---|---|---|---|
| `cenpaya-app` | Yes | AUTH -> `cenpaya-auth`; FINANCIAL -> `cenpaya-supabase` | Existing R2 `MEDIA_BUCKET`; existing KV `CACHE` if used; Workers AI `AI` | SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, ALLOWED_ORIGINS, GEMINI_API_KEY, SUPABASE_AI_HMAC_SECRET, SUPABASE_AI_READ_URL, AI_SEARCH_NAME, MEDIA_URL_SIGNING_SECRET, INTERNAL_CALL_SECRET, ESCROW_INTERNAL_SECRET, VIDEO_PROCESSOR_URL/TOKEN, VAPID keys, Resend credentials, UPSTASH_REDIS_REST_URL/TOKEN if enabled |
| `cenpaya-auth` | No | None | Existing optional KV only if used | SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, OTP_PEPPER, RESEND_API_KEY/RESEND_FROM, BREVO_API_KEY/BREVO_FROM_EMAIL, SMSPRO, ZOMLOA, TERMII and ESMS_AFRICA credentials |
| `cenpaya-supabase` (Financial) | No | None | Preserve existing bindings, if any | SUPABASE_URL, SUPABASE_ANON_KEY, JWT verification/signing secrets, ESCROW_INTERNAL_SECRET, payment-provider credentials and PAYMENT_ENVIRONMENT |

## Critical resource notes

- R2 bucket name is `cenpaya-media`. The `MEDIA_BUCKET` binding on App must point to that existing bucket.
- Copy the exact existing KV namespace ID into App only if the application cache module is enabled.
- Workers AI is bound to App as `AI`. Gemini and Upstash Redis credentials belong on App as secrets.
- The video processor uses the existing `cenpaya-media` R2 bucket as primary and Tigris as backup. Configure `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `TIGRIS_ACCESS_KEY_ID`, `TIGRIS_SECRET_ACCESS_KEY`, and `TIGRIS_BUCKET_NAME` in the video processor host secret manager. Never put these credentials in the browser or GitHub.
- The App Worker now runs the four-hour application maintenance schedule, including social counter repair, video processing/cleanup, moderation, notification delivery and cache maintenance.
- The Financial Worker retains its five-hour Supabase maintenance schedule and owns financial APIs, including subscriptions, referrals, boosts and campaigns.
- Marketplace order/escrow orchestration runs in App, but every financial state transition and settlement is performed by Financial through its private service binding.
- Keep Auth and Financial private. Only App should receive public browser traffic.
- GitHub source cleanup does not delete deployed Cloudflare Worker resources or custom routes. Retire the old Gateway, Commerce, Social and Platform deployments and their routes in Cloudflare only after App, Auth and Financial have been deployed and smoke-tested.

Never commit production secrets to GitHub or put them in frontend `VITE_*` variables.
