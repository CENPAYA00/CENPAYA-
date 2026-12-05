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

## Chat partitioning (2026-12-05)
`chat_messages` is hash-partitioned by `thread_id` (16 partitions). All messages of one chat stay together, so the rules `(thread_id, seq)` and `(thread_id, client_msg_id)` stay unique. The primary key is `(thread_id, id)`. Because a foreign key can no longer point at `id` alone, deleting a message removes its attachments, reports, per-user deletions and AI insights through the trigger `chat_messages_cascade`. Realtime publishes through the parent table (`publish_via_partition_root = true`). Always include `thread_id` when looking up a message by `id` so Postgres reads one partition. `send_chat_message` returns the existing row for a retry, so retries do not create gaps in `seq`.

## Content moderation (2026-12-05)
- `moderation_rules`: editable regex rules in English and French (scam, off-platform payment, abuse, threats, sexual, illegal, spam). Add or turn off rules with plain SQL.
- Triggers scan new chat messages, marketplace messages, posts, comments, community posts and comments, and listings. A scan never blocks the user's action.
- `moderation_flags` is the review queue:
  - A keyword hit waits for a Gemini check (`pending_ai`), except `high` severity hits, which go straight to a person (`open`).
  - Chat images are queued for Gemini.
  - Long texts get an advisory AI-written label that is never auto-actioned and never penalises a user.
  - If Gemini fails 3 times, the item goes to human review.
- Admins use `moderation_flags_list` and `moderation_flag_resolve`. The Gemini worker lives in `src/moderation.ts` on the `moderation-gemini` branch of the API Worker, using the RPCs `moderation_claim_pending` and `moderation_complete` (service role only).
- Videos are not enabled in the app yet. When they are, use Cloudflare Stream and add a video check.
