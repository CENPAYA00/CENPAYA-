# CenPaya product scope and launch exclusions

CenPaya's active launch experience is commerce-first. The launch application focuses on Marketplace, Freelance Services, Orders, Wallet, Profile, buyer–seller chat, support and transactional notifications.

## Deferred from the active launch application

- Social feed, post creation, post detail pages, comments and reactions.
- Reels and social video browsing.
- Follows, follower/following lists and social profile activity.
- Social saved-post folders and post interactions.
- Coupons and standalone social boosting entry points.
- Social notifications such as likes, comments, follows and mentions.
- Communities, social groups, group invitations/polls and standalone Pages.
- User-facing Activity Log / personal browsing and action history.

The active frontend routes redirect retired social URLs to Marketplace. The App Worker rejects retired social API endpoints. Retired social page components and handlers are removed from `main` and preserved on `archive/non-commerce-features-2026-12-22`. Profile screens show commerce listings and services rather than social posts or follow controls. Search is limited to products and freelance services. Seller listing/service promotion remains available through commerce-owned boost controls.

## Source and data preservation

This is a product-scope exclusion, not permission to erase source code or data. Removed source files are preserved on the dedicated archive branch for future review. Historical Supabase/D1 migrations and existing database records remain in `main` because they are part of the schema history and may contain user data. Retired social APIs are not routed by the active application.

Existing D1 community/group tables, Supabase social records, activity-history records and audit data remain intact. Do not drop tables, delete records, or remove triggers as part of this frontend/Worker gating work. Any later archive or cleanup requires a separate reviewed migration after foreign keys, triggers, backups, retention obligations and downstream consumers are checked.

## Features deliberately retained

- One-to-one buyer–seller chat and transactional notifications.
- Marketplace listings, freelance services, orders and seller profiles.
- Wallet, subscription and referral access.
- Support tickets and content reports.
- Admin security audit logs, financial ledger, escrow/payment history, and other financial records.

The admin audit trail and financial ledger are not the user-facing Activity Log and must not be removed.
