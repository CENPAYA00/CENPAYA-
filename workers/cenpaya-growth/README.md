# cenpaya-growth

**Responsibility:** Referrals, Boosting Engine campaign controls, campaign targeting, lifecycle and performance reporting.

**Routes:** `GET /api/v1/boosts/campaigns`, `GET/PATCH /api/v1/boosts/campaigns/:id`, and `POST /api/v1/boosts/events`. The existing paid boost and monthly subscriber-claim endpoints continue through the Financial Worker; database triggers create the campaign records from the authoritative charge/claim rows.

**Ownership boundaries:**
- Growth owns campaign status, audience targeting and campaign analytics.
- `cenpaya-supabase` remains the only authority for wallet charges, subscriber entitlements and refunds.
- `cenpaya-feed` selects eligible sponsored listings and labels them; organic feed ranking remains separate.
- A campaign is only eligible for delivery while its listing is active, approved and not removed.
- Campaign expiry is maintained by the existing scheduled maintenance owner through `expire_boost_campaigns()`; no new Cloudflare cron is enabled here.

Sponsored placements must remain clearly labelled and must never silently replace organic ranking.
