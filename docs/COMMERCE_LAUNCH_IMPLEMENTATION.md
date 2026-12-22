# CenPaya commerce launch: approved implementation contract

Status: development specification. Not production-approved. Source features and existing database tables must be preserved. No live financial data migration or deployment without staging validation.

## Five destinations
- Marketplace (`/market`): approved active products, search, Sell (`/create-listing`), listing details, message seller, escrow checkout.
- Freelance (`/services`): approved active services, search, Offer service (`/create-service`), escrow orders.
- Orders (`/my-orders`): funded/pending/completed/disputed orders, delivery confirmation, release/refund and order-scoped conversation.
- Wallet (`/wallet`): read-only balance, MTN/Orange top-up, withdrawal and ledger history.
- Profile (`/profile`): verified status, My Listings, My Services, ratings.

Header: message inbox with unread count, **transactional-only** notifications (payment, order, dispute, message), menu. Sidebar: Subscription, Referrals, AI Assistant disabled Coming Soon, Saved, Settings, Support. Support must expose support agents and admin contact. Keep staff, support agent and vice admin interfaces.

## Deferred without deleting data or source
Social feed, Create Post, Reels, social videos, boosting, follows, social search, strangers/group/disappearing chats, coupons, user activity feed, social notifications. Preserve original code in Git history; only move files to `deferred/` after imports and routes are safely updated. Never delete financial/security audit logs or transactional notifications. Video is permitted only as short listing media, with existing server duration limit preserved.

## Public listing visibility and lifecycle
- All approved, active product/service listings from supported CEMAC countries are discoverable by all app users, regardless of viewer country; expose country and city, not exact private addresses. Country filters are optional, not implicit exclusion.
- Hide pending/rejected/suspended/deleted listings from public results. Honor seller availability and cross-border delivery constraints at checkout.
- Inventory updates must be atomic with order reservation/funding, preventing overselling. When available quantity reaches zero, mark `sold_out`, disable Buy, remove from normal results. Keep order/dispute links accessible. Seller may edit, mark sold out, restock, or soft-delete; preserve evidence and historical records.
- Services use available/busy/unavailable rather than product stock. Soft-delete preserves active orders.

## Subscription and referral pricing (XAF)
- Free: no subscription; seller escrow 5%.
- Premium monthly: 1,000 XAF for one calendar month; seller escrow 2%.
- Premium yearly: 6,000 XAF for twelve calendar months; seller escrow 2%.
- Referral bonus: 500 XAF for the referred person's first successfully settled monthly Premium purchase, 1,000 XAF for first yearly Premium purchase. One lifetime first-subscription reward per genuine referred account; no self-referrals, duplicate rewards, refunded/reversed payments or rewards before settlement.
- Renewals extend from later of current expiry and payment confirmation. Expiry returns to Free without removing listings, orders or wallet data. Verified badge must depend on real verification, not payment.

## Escrow and money safety
- Seller bears CenPaya escrow fee: 5% Free, 2% Premium, locked when order is funded; never retroactively changed by subscription expiry/upgrade. Fee deducted at final settlement, not on escrow funding. Show buyer total and seller estimated payout before commitment.
- On full refund waive CenPaya escrow fee; on partial refund calculate against seller's actual final payout. Disputed funds remain locked pending authorized resolution. Order/fee/ledger updates must be atomic, idempotent and audited. Never use frontend price constants to authorize money moves.
- Top-up and withdrawal: CenPaya adds no commission; aggregator charges are separately disclosed and borne by user where provider contract permits. Verify licensed provider escrow/custody model and CEMAC compliance before real-money release.

## Role migration
- Final roles: `admin` (inherits former `owner` powers), `vice_admin`, `staff_member`, `support_agent`, `user`.
- Before removing `owner`, audit all frontend, Worker, database RLS/RPC, service role and admin permission checks. Migrate existing owner accounts to admin in an approved, reversible transaction; test non-escalation and lockout recovery. No automatic role grants or deletion of audit history.

## Feature ownership
- Supabase Auth: sign-up/login; `cenpaya-auth` for OTP/session verification.
- Supabase direct with RLS: public listing/service reads and search, profile/avatar, saved, country/legal data, wallet read-only authorized view, chat/realtime.
- `cenpaya-app`: listing media R2, AI listing detector (advisory), offline chat alerts, support/admin.
- `cenpaya-supabase`: wallet mutations, payment-provider calls, subscriptions, referral payouts, escrow, dispute-related money movements.
- AI Assistant is Coming Soon until core launch flows pass, even if separate Gemini development exists.

## Release gates
1. Sign-up/login and role checks.
2. Create approved product/service listing with images and optional short listing video; cross-country visibility/location and safe sold-out/soft-delete.
3. Sandbox wallet top-up and withdrawal fee display.
4. Sandbox escrow funding with locked 5%/2% fee, safe inventory reservation.
5. Confirm delivery/release or dispute/refund with ledger reconciliation and idempotency.
6. Monthly/yearly subscriptions and first-subscription referral payout with expiry/renewal tests.
7. Chat, transactional alerts, support, and admin permissions.

No production deployment or database writes until these checks pass and payment-provider terms are confirmed.
