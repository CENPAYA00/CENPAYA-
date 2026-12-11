# CenPaya backend — exactly six Cloudflare Workers

Only these six directories are deployable Workers:

1. **cenpaya-gateway** — the sole public entry point; CORS, rate limiting and routing through private Service Bindings.
2. **cenpaya-auth** — Supabase Auth sessions, OTP verification, password reset and verification delivery.
3. **cenpaya-social** — profiles, posts, feed, community, chat, notifications and push delivery.
4. **cenpaya-commerce** — marketplace, listings, orders, referrals, boosts, subscriptions and escrow request orchestration.
5. **cenpaya-platform** — media/video, AI, admin/moderation, control plane, cache and scheduled platform processing.
6. **cenpaya-supabase** — the Financial Worker; sole authority for wallet balances, ledger writes, payment authorization and escrow settlement.

## Internal modules

Domain code that previously lived in separate Worker folders is now stored inside its owning Worker under `modules/`:

- Social: `modules/chat`, `modules/feed`
- Commerce: `modules/marketplace`, `modules/growth`, `modules/escrow`
- Platform: `modules/admin`, `modules/ai`, `modules/cache`, `modules/control`, `modules/jobs`, `modules/storage`

These are source-code modules, not separate Workers. They have no independent Wrangler deployment configuration or deployment package. Their routes and scheduled tasks are invoked by the owning Worker.

## Architecture constraints

- Supabase PostgreSQL and Supabase Auth remain the only application database and identity source; no D1.
- Financial remains the only authority for balances, ledger writes, payment confirmation and escrow settlement. Commerce requests financial actions; it does not mutate balances.
- Tigris is primary video storage and Backblaze B2 is backup. Preserve the server-enforced 180-second video duration cap.
- Preserve all admin, moderation, staff and support-agent functionality.
- Gateway is the only public Worker. The other five use private Service Bindings.
- Cloudflare deployment and production cutover are separate from this GitHub source consolidation. Existing live Worker deployments and custom routes must be retired in Cloudflare after the six replacements are deployed and smoke-tested.
