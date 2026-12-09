# cenpaya-feed

**Responsibility:** Feed Engine — organic ranking, discovery, personalization, trending content, pagination and sponsored placement eligibility.

The existing organic feed endpoint remains in `workers/cenpaya-social/src/social.ts`, preserving its relationship ranking, interest signals, visibility checks and engagement events. This Worker exposes `GET /api/feed/sponsored` separately and selects only currently active Growth campaigns whose listings are active, approved, visible and within their configured country/city/category targeting.

The Home UI places clearly labelled sponsored listing cards after the first organic feed items. Sponsored impressions/clicks are recorded through Growth's campaign event route. Organic posts are not removed, replaced or secretly re-ranked by paid campaigns.
