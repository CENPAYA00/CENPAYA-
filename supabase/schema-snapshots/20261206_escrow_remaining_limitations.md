# Escrow hardening: remaining verified limitations

Audit date: 2026-12-06  
Repository: `CENPAYA00/CENPAYA-`  
Production Supabase project: `vtfwglrjjznxxujrlcnb`

This is a read-only audit record. It does not apply database changes or change deployed Workers.

## Verified as working / present

- Product escrow repair migration `20261206010522` and escrow hardening migration `20261206115533` are recorded as applied in the live Supabase migration registry.
- Product checkout amount integrity, dispute opening, and seller-win release were previously tested in a rollback-only transaction. No test data was retained.
- The active Supabase cron job `escrow_auto_48h` runs hourly (`0 * * * *`) and calls `public.escrow_auto_48h()`.
- The live `escrow_auto_48h()` function covers:
  - eligible product escrow auto-release;
  - service-order refunds when the seller misses the confirmed delivery deadline;
  - service milestone auto-release after the 72-hour review period by calling `auto_release_service_milestone()`.
- The five most recent recorded runs of `escrow_auto_48h` on 2026-12-06 completed with status `succeeded`. This confirms the scheduled function ran, not that a real service milestone was settled.
- The live database currently has **1 product order, 0 service orders, and 0 service milestones**. Consequently, service settlement cannot be end-to-end verified against a real service order yet.
- The three legacy trigger helper functions named `release_escrow_on_status_change()`, `require_delivery_before_release()`, and `set_auto_release_deadline()` are absent from the live function catalog.
- The separate legacy function `auto_release_service_orders()` still exists. It has no catalog dependency references, is not called by the active cron job, and no call site was found in the accessible `main` or `Api-worker` repository sources. Its historical payout logic differs from the current milestone settlement path. It is a removal candidate, but external deployed callers have not been ruled out, so it was not dropped.

## Staff dispute-record repair prepared (repository-only)\n\nMigration [`20261206123000_fix_staff_escrow_dispute_records.sql`](../migrations/20261206123000_fix_staff_escrow_dispute_records.sql) now prepares the staff dispute-record repair. It adds an explicit `raised_by_type` (`party` or `staff`), updates the dispute validation trigger to authorize staff-raised records only for owners/super-admins, and changes `admin_escrow_action(..., 'dispute', ...)` to create a typed `order_disputes` row before marking the product/service escrow disputed. It also preserves the staff actor in `raised_by` and the admin audit log, locks the target order row, and avoids duplicate cases under the current unique-index rules. This migration is committed to GitHub only; it has **not** been applied to production or tested against live rows.\n\n## Remaining issues requiring implementation

### 1. Staff dispute actions can bypass case creation

The live `admin_escrow_action()` function allows a single owner/super-admin to take an action. For `p_action = 'dispute'`, both the product and service branches directly set the order status to `disputed` and set `dispute_hold`; they do not insert a corresponding `order_disputes` case row. This can create a disputed order with no formal dispute record.

The safe fix is to make this action call a shared, atomic dispute-opening routine that creates the correctly typed case and then changes the order state. Do not patch only the status update.

### 2. Dispute resolution is single-person

The live `admin_resolve_dispute()` function allows one authorized staff member to choose the outcome and perform the settlement. The live `admin_escrow_action()` function likewise permits one owner/super-admin to release, refund, cancel, or dispute an order.

There is no independent second-person approval step in these functions. A dual-control design needs an approval record, immutable requester/approver identities, prevention of self-approval, expiry/cancellation rules, row locking, and a single atomic settlement step. This was not added without a reviewed approval policy and staging tests.

### 3. Service checkout is not end-to-end connected in the checked Worker branch

The frontend `src/pages/Checkout.tsx` calls `/api/v1/checkout/service-orders`, but the checked `Api-worker` branch does not implement that financial checkout route. Its `src/index.ts` routes marketplace and order-workflow APIs, and its scheduled handler runs media, video, maintenance, and moderation jobs—not financial checkout.

The frontend `src/pages/ServiceOrder.tsx` also presents new service-order checkout as disabled and says the financial tables are absent. That statement is stale: the live Supabase service-order tables and settlement functions exist, although they currently contain no orders. The frontend and the actual financial Worker must be reconciled before service checkout is enabled. Do not enable the button until the correct financial Worker route, atomic wallet hold, package pricing, and settlement callbacks are verified together.

### 4. Reconciliation coverage is incomplete in production

The repository contains `20261206120500_fix_escrow_reconcile_product_dispute_scope.sql`, which adds `d.order_type = 'product'` to the product dispute reconciliation check. That file is repository-only and has not been applied to production.

The live `escrow_reconcile()` definition still lacks that product-type filter and only reconciles product `orders`; it does not reconcile service-order escrow or milestone accounting. The current live call returned no rows, but that is not a complete service-escrow health check.

### 5. Historical migration source remains unrecovered

The live migration registry records `20261206115604_escrow_sanitize_insert_drop_order_type_rule` as applied, but the original SQL body was not found in the repository. The current live `orders_sanitize_insert()` function definition is captured in `20261206_production_reconciliation.sql` as an end-state definition. It is not a substitute for the missing historical migration body.

## Safe next implementation order

1. Reconcile the frontend service-order page and financial checkout Worker endpoint; add integration tests before enabling service checkout.
2. Repair `admin_escrow_action()` so a dispute always creates a typed case record atomically.
3. Design and test dual approval for high-impact staff settlement actions, then commit a migration and matching API/UI changes.
4. Extend reconciliation to service orders and milestones, with explicit ledger-entry semantics and idempotency checks.
5. Confirm all deployed callers before removing `auto_release_service_orders()`.
6. Recover the exact `20261206115604` source from an authenticated migration backup or developer archive if available; never reconstruct its historical SQL by guessing.

## Change boundary

This audit only records findings. No production schema, data, cron job, or deployed Worker was changed during this audit. Existing escrow migrations and the pending reconciliation follow-up remain as previously recorded.

## Follow-up verification: staff dispute repair

The staff dispute migration was fetched from GitHub and executed inside a database transaction that was explicitly rolled back. PostgreSQL accepted the DDL and function replacements; no schema or data changes were committed by this syntax/dependency check. This is not equivalent to applying the migration or exercising the RPC end to end.

At the time of verification, production contained one product order and it was already `released`; there were zero service orders and zero active disputes. Therefore there was no eligible live order on which to run a realistic staff-dispute test without creating artificial financial data. The migration remains repository-only and must be applied and tested in staging before production rollout.

## Dual-control remains intentionally unimplemented

The live `admin_resolve_dispute(uuid,text,text)` function still allows one authorized staff member to resolve and settle a dispute. A safe two-person approval workflow needs an explicit operational policy (which roles may request and approve, whether owner/super-admin is required, approval expiry, cancellation/rejection behavior, and whether the same two-person rule applies to refunds/releases as well as dispute rulings). No settlement path was changed without that policy. The next implementation should store immutable requester/approver identities and the exact proposed outcome/amount, reject self-approval, lock the dispute/order, and settle atomically only after independent approval.


## Follow-up hardening: frontend fail-closed and service reconciliation

The frontend checkout was rechecked against the actual `Api-worker` source. The financial Worker does not implement `/api/v1/checkout/service-orders`. The main checkout page previously marked a service package as quote-ready and attempted that missing endpoint. This could present an apparently payable checkout despite the missing server transaction.

The main branch now fails closed for service checkout: service quotes are not marked ready, the payment handler rejects service orders before any request, and the page explains that no payment is taken because the configured financial Worker lacks the atomic service-order checkout route. The service-order page's warning was corrected: service-order tables and settlement routines do exist in Supabase; the missing piece is the deployed financial Worker integration. Existing product checkout behavior is unchanged.

A repository-only migration, `20261206150000_extend_escrow_reconcile_to_service_orders.sql`, extends `escrow_reconcile()` to:
- scope product dispute checks to `order_type = 'product'`;
- detect service orders missing an escrow-hold ledger entry;
- compare service-order released totals with aggregate `ESCROW_PAYOUT` ledger entries;
- detect closed service refunds without a reversal ledger entry; and
- detect service orders in disputed state without an active service dispute.

The replacement function was executed inside a transaction and rolled back successfully for PostgreSQL syntax/dependency validation. The migration has **not** been applied to production. Production currently has zero service orders, so service reconciliation cannot yet be validated against real service financial activity.

## Remaining deployment/policy gates

- Service checkout is now safely disabled in the frontend rather than presenting an unavailable payment path. Completing service checkout requires implementing and testing the actual financial Worker transaction: server-side package/price validation, idempotency, atomic wallet debit and escrow hold, service-order and milestone creation, and reliable event synchronization. This cannot be safely substituted with a marketplace workflow-only route.
- Two-person staff approval remains unimplemented. It must cover a defined set of actions and role rules, with explicit expiry and rejection/cancellation behavior. The code must not silently choose whether dual control applies only to dispute rulings or also staff refunds/releases/cancellations. No settlement behavior or live database permissions were changed for this policy-dependent feature.
- The reconciliation migration is repository-only until staged against real service-order ledger examples.
