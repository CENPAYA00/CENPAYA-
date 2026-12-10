# Corrected analysis of the Worker fixes

The original review was performed against `main` at commit `0e585d3`, before the separate commit that removed the legacy `api-worker/` source directory. This implementation is reconciled with the later `main` head and keeps that deletion intact.

## Problems addressed
1. Gateway route patterns did not match frontend paths; multiple market, post, profile, group, support, report, staff, reel and session requests fell through to the legacy API or the wrong Worker.
2. Password reset rejected every code because the regex matched a literal backslash.
3. The versioned admin moderation flags route was sent to Financial instead of Admin.
4. Notification center, push subscriptions and email delivery were not owned by the extracted Chat Worker; Jobs depended on the legacy API Worker.
5. SMS provider routing was limited to SMSPro/Zomloa, without CEMAC country routing or explicit unsupported-country rejection.
6. Phone verification updated the Auth user before the profile conflict check.
7. A single failed scheduled task could reject the Promise.all group and obscure the status of other tasks.
8. Wrangler source configs did not document the R2/KV resources used by Workers, and Social lacked its AI service binding.
9. Several facade Workers declared unused API_CORE bindings.
10. Architecture documentation still described the earlier per-Worker branch model.
11. Auth verification had a TypeScript return-type issue.
12. Gateway requests could forward service headers to ordinary public routes.

## Implemented in this change
Gateway route ownership and tests; notification and push handlers in Chat; Jobs delivery through Chat and per-task failure reporting; Admin routing for moderation flags; auth fixes for password-reset OTP, SMS provider routing, phone/profile update order and TypeScript types; removal of unused API_CORE bindings from facade Workers; resource-binding templates and updated architecture/route documentation.

## Still requiring deployment or external confirmation
- Fill actual R2 bucket names and KV namespace IDs only where those bindings are required; placeholders are intentionally not deployable.
- Keep the legacy deployed `cenpaya-api` service and Gateway API_CORE binding until production logs show zero `gateway_legacy_fallback` entries for several days. Then disable fallback and plan Cloudflare-side retirement separately.
- Coordinate the old `cenpaya-api` cron and the `cenpaya-jobs` cron to avoid duplicate notification delivery. This repository change does not change live Cloudflare cron settings.
- Confirm Termii and eSMS Africa account configuration, API endpoint and delivery coverage before enabling those providers. eSMS Africa requires `ESMS_AFRICA_SEND_URL`.
- Supabase has both the Worker `auth_verification_challenges` flow and older SMS RPCs; do not remove either without checking live callers.
- Chat/feed still reuse established Social handlers; this change does not create a separate ranking engine.
- No Cloudflare deployment, production secret change, live SMS send or live database write is performed by this GitHub commit.
