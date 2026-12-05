# Supabase database snapshot (project `vtfwglrjjznxxujrlcnb`)

Snapshot taken 2026-12-05 from the live project. Supabase Postgres is the only database and the only auth provider.

## Size and security
| Item | Value |
|---|---|
| Tables in `public` | 179 (all have Row Level Security enabled) |
| RLS policies | 195 |
| Functions in `public` | 324 (SECURITY DEFINER ones are guarded by `is_owner`, `is_super_admin`, `assert_payment_worker`, `acting_user_allowed` or are read-only) |
| `api` schema | 11 views that give the API Worker D1-shaped names (security_invoker) plus `api_exec`, `api_exec_batch` |
| Extensions | pg_cron, pg_net, pg_stat_statements, pg_trgm, pgcrypto, supabase_vault, uuid-ossp |
| Realtime tables | chat_messages, chat_thread_members, notifications |
| Auth users / `public.users` | 35 / 14 |

"Service-only" tables (RLS on, no policies) are reachable only via SECURITY DEFINER functions or the service role: wallets-adjacent config (membership_plans, boost_tiers, app_setting_rules, platform_payment_adapter_configs), sync_outbox, team_* internals, account_controls and others.

## Scheduled jobs (pg_cron)
| Job | Schedule |
|---|---|
| purge_expired_chat | every 10 min |
| auto_lift_suspensions | every 10 min |
| retry_failed_notifications | every 15 min |
| sync_outbox_health_check | every 15 min (obsolete, see below) |
| escrow_auto_48h | hourly |
| api_session_cleanup | 03:15 daily |
| expire_memberships | 03:00 daily |
| cache_outbox_cleanup | 03:30 daily |
| media_queue_cleanup | 03:45 daily |

## Domains
- **Money:** wallets, wallet_topups, transactional_ledger, system_withdrawals, orders, service_orders and milestones, disputes, escrow, referrals, memberships, boost tiers/charges, country price overrides, aggregator fees. Written only by the `cenpaya-supabase` worker or SECURITY DEFINER RPCs.
- **Chat:** chat_threads, chat_thread_members, chat_messages (per-thread `seq`, `client_msg_id` idempotency, disappearing timers 24h/7d/21d/40d/90d), groups, attachments, media_deletion_queue, cache_invalidation_outbox.
- **Social/community/marketplace:** posts, comments, reactions, communities, listings, categories, reports, notifications.
- **Teams:** team_*, staff_*, engineering_* workspaces, tasks, escalations, audit logs.
- **Config:** app_settings, feature_flags, supported_countries, regional_market_configurations, legal documents.

## Findings to act on later
1. Data volume is small: most user-facing tables (posts, chat, community) are empty, and `listings` has 1 row. Confirm the D1 import brought everything you expect before launch.
2. `sync_outbox` (21 rows), `sync_alerts` (1 row) and the cron `sync_outbox_health_check` belong to the retired D1-sync design. Safe to drop once you confirm nothing reads them.
3. `legacy_function_archive`, `legacy_users_archive` and `archive_policy_backup_20261127` are archives only. Export and drop when no longer needed.
4. Turn on leaked-password protection in Supabase Auth (dashboard, may need a paid plan).
5. Only the first 80 or so SQL statements of the API Worker were validated against this schema. Watch Worker logs after deploy.
