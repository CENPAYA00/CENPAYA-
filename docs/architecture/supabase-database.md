# Supabase database snapshot

Live project: `CENPAYA` (`vtfwglrjjznxxujrlcnb`). Snapshot checked 2026-12-05. Supabase Postgres is the only application database and Supabase Auth is the only identity provider.

## Live schema inventory
| Item | Live value |
|---|---:|
| `public` base tables | 175 |
| `public` views | 3 |
| `public` functions | 316 |
| `public` RLS policies | 195 |
| `public` tables without RLS | 0 |
| `api` compatibility views | 11 |
| `d1_import` historical import tables | 125 |
| `d1_import` tables that still contain retained rows | 16 |

Every public base table currently has RLS enabled. This does not by itself prove every policy is correct; continue to review ownership predicates and privileged functions.

## Application domains
- **Identity and profiles:** Supabase Auth, `public.users`, profile details, privacy and account controls.
- **Money:** wallets, top-ups, withdrawals, transactional ledger, escrow, orders, service orders, disputes, referrals, memberships, boosts, payment methods and reconciliation.
- **Social/community:** posts, comments, reactions, follows, communities, reports, collections and feed preferences.
- **Chat and notifications:** chat threads, members, messages, attachments, notifications and push devices.
- **Administration:** permissions, general staff management, audit logs, support, platform settings and feature controls. The retired engineering department is not part of the active application; its historical database migrations remain for audit and data preservation.

## Historical import schemas
The live project retains `d1_import` (125 tables, 16 with rows) and `archive_demo` as historical import/backup areas. They are inside Supabase, but they are **not** the active application database. Application code, gateways and Edge Functions must use the canonical `public` schema and approved RPCs, never `d1_import` or `archive_demo`. Do not drop these schemas as part of a code-only update; retained rows may be needed for audit/recovery.

The repository's `archive/d1-legacy/` folder is a historical reference and must not be deployed.

## Current findings to track
- Supabase's security advisor reports leaked-password protection is disabled; enable it in Supabase Auth settings.
- One duplicate index exists on `public.user_legal_acceptances`; remove only after confirming which constraint/index must remain.
- Three tables have overlapping permissive SELECT policies; consolidate after checking the combined access semantics.
- The advisor reports multiple callable SECURITY DEFINER functions. Review each function's authorization guard and grants; do not blanket-revoke functions that are intentionally used by the application.
- All public tables have RLS enabled, but each policy still needs semantic review.

## Migrations
Supabase migrations are the only active database migration stream. Compare repository migrations with the live migration ledger before creating or applying changes. This task updates repository code and documentation only; it does not apply DDL or alter live records.
