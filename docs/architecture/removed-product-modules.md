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

The active frontend routes redirect retired social URLs to Marketplace. The App Worker rejects retired social API endpoints. Profile screens show commerce listings and services rather than social posts or follow controls. Search is limited to products and freelance services. Seller listing/service promotion remains available through commerce-owned boost controls.

## Source and data preservation

This is a product-scope exclusion, not permission to erase source code or data. Social page components, supporting modules and historical migrations remain in Git for possible future review. They are not imported or routed by the active launch application, and retired social API endpoints are blocked at the App Worker boundary.

Existing D1 community/group tables, Supabase social records, activity-history records and audit data remain intact. Do not drop tables, delete records, or remove triggers as part of this frontend/Worker gating work. Any later archive or cleanup requires a separate reviewed migration after foreign keys, triggers, backups, retention obligations and downstream consumers are checked.

## Features deliberately retained

- One-to-one buyer–seller chat and transactional notifications.
- Marketplace listings, freelance services, orders and seller profiles.
- Wallet, subscription and referral access.
- Support tickets and content reports.
- Admin security audit logs, financial ledger, escrow/payment history, and other financial records.

The admin audit trail and financial ledger are not the user-facing Activity Log and must not be removed.
