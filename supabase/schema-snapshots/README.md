# Production schema recovery snapshots

These files preserve verified definitions read from the live CenPaya Supabase project. They are recovery artifacts, not historical migration files.

## 2026-12-06 snapshot

- Source project: `vtfwglrjjznxxujrlcnb`
- Supabase migration history observed at snapshot time: **134 versions**
- Files in `supabase/migrations/` on `main` at snapshot time: **10**
- Historical migration SQL bodies not represented in that folder at snapshot time: **124**
- Snapshot: [`20261206_production_reconciliation.sql`](./20261206_production_reconciliation.sql)

The SQL snapshot contains verified definitions for selected production features:
- the marketplace checkout idempotency table and index;
- the 16-way hash partition layout for `public.chat_messages`;
- the production `api_exec` / `_api_run` definitions;
- moderation review, appeal, queue, scan, and resolution functions;
- the marketplace chat inbox/start-chat functions and idempotent chat send function.

## Escrow migration recovery

The following escrow migration source has now been recorded on `main`:

- [`20261206010522_repair_escrow_disputes_pricing_and_grants.sql`](../migrations/20261206010522_repair_escrow_disputes_pricing_and_grants.sql)
- [`20261206115533_escrow_hardening_state_machine_insert_sanitize_reconcile.sql`](../migrations/20261206115533_escrow_hardening_state_machine_insert_sanitize_reconcile.sql)

The live Supabase migration registry reports the second migration as applied. It also reports a later migration named `escrow_sanitize_insert_drop_order_type_rule` (version `20261206115604`). The registry does not retain that migration's SQL body, and a repository search found no copy of it. The current live `public.orders_sanitize_insert()` definition has therefore been captured in the production reconciliation snapshot as a verified end-state definition. This is **not** the original historical migration body, so the missing migration remains unrecovered and must not be recreated by guessing.

A separate repository-only follow-up, [`20261206120500_fix_escrow_reconcile_product_dispute_scope.sql`](../migrations/20261206120500_fix_escrow_reconcile_product_dispute_scope.sql), tightens the reconciliation query so a service dispute with a coincidentally matching UUID cannot mask a missing product dispute. This follow-up has **not** been applied to production.

## Staff dispute-record repair\n\nThe repository-only migration [`20261206123000_fix_staff_escrow_dispute_records.sql`](../migrations/20261206123000_fix_staff_escrow_dispute_records.sql) makes staff-created disputes produce typed case records and records the staff actor. It has not been applied to production.\n\n## Remaining escrow audit\n\nSee [2026-12-06 escrow remaining limitations](./20261206_escrow_remaining_limitations.md) for the verified service scheduler, staff dispute-control gaps, Worker checkout mismatch, reconciliation scope, and unrecovered migration details.\n\n## Important limitations

The snapshot is **not a complete database restore** and must not be treated as the original 124 missing migration files. It does not yet include every table constraint, trigger, RLS policy, grant, extension, publication, cron job, or every function body. Those require a full schema/catalog export and validation against a clean database.

The snapshot is intentionally stored outside `supabase/migrations/` so that Supabase CLI does not automatically treat it as a pending production migration. It has not been executed against production.

The escrow migration files are repository source recovery for migrations already recorded as applied remotely, except for the explicitly identified reconciliation follow-up. They were committed to GitHub only; they were not executed against production as part of this repository update.

## Recovery plan

1. Preserve all existing migration files and commit history.
2. Recover original historical SQL from developer backups, old branches, or authenticated Supabase CLI migration fetch where available.
3. Use a full schema dump to complete the reference snapshot for objects whose original migration source cannot be recovered.
4. Compare a restored staging database against production before declaring the repository reproducible.
5. Only then reconcile `MIGRATIONS_APPLIED.md` with the actual remote migration registry.

No production database changes were made while creating these recovery artifacts.
