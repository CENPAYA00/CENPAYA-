# Production schema recovery snapshots

These files preserve verified definitions read from the live CenPaya Supabase project. They are recovery artifacts, not historical migration files.

## 2026-12-06 snapshot

- Source project: `vtfwglrjjznxxujrlcnb`
- Supabase migration history observed: **134 versions**
- Files in `supabase/migrations/` on `main` at inspection: **10**
- Historical migration SQL bodies not represented in that folder: **124**
- Snapshot: [`20261206_production_reconciliation.sql`](./20261206_production_reconciliation.sql)

The SQL snapshot contains verified definitions for selected production features:
- the marketplace checkout idempotency table and index;
- the 16-way hash partition layout for `public.chat_messages`;
- the production `api_exec` / `_api_run` definitions;
- moderation review, appeal, queue, scan, and resolution functions;
- the marketplace chat inbox/start-chat functions and idempotent chat send function.

## Important limitations

The snapshot is **not a complete database restore** and must not be treated as the original 124 missing migration files. It does not yet include every table constraint, trigger, RLS policy, grant, extension, publication, cron job, or every function body. Those require a full schema/catalog export and validation against a clean database.

The snapshot is intentionally stored outside `supabase/migrations/` so that Supabase CLI does not automatically treat it as a pending production migration. It has not been executed against production.

## Recovery plan

1. Preserve all existing migration files and commit history.
2. Recover original historical SQL from developer backups, old branches, or authenticated Supabase CLI migration fetch where available.
3. Use a full schema dump to complete the reference snapshot for objects whose original migration source cannot be recovered.
4. Compare a restored staging database against production before declaring the repository reproducible.
5. Only then reconcile `MIGRATIONS_APPLIED.md` with the actual remote migration registry.

No production database changes were made while creating these recovery artifacts.
