# Applied migrations (live project)

The live project is the source of truth. Versions are `YYYYMMDDHHMMSS`.

| Period | Theme |
|---|---|
| 20261115 | Financial and escrow schema, fees, withdrawals, app settings |
| 20261117-18 | Security hardening, referrals, memberships, mobile money, platform API vault |
| 20261119-21 | Boost redesign, MTN/Orange aggregators, wallet top-ups and withdrawal finalizer |
| 20261123 | Escrow settlement, freelance lifecycle, dispute and refund handling |
| 20261124-25 | Staff roles, payment adapters, dynamic countries, country prices and fees |
| 20261126-27 | Support tickets, team management, engineering workspaces, gateway webhooks |
| 20261128 | Role alignment, dead-code archive, RLS init-plan fixes, boost v2, worker bridge |
| 20261130-1201 | historical application-data import into Supabase and consolidation of social/community/marketplace records |
| 20261203 | Chat at scale (seq, realtime, RLS), disappearing messages, groups, media/cache queues, RLS for social tables, `api_worker_compat_layer`, `api_sql_checker` |
| 20261203150947 | `notification_devices_push_endpoint_unique` |
| 20261205 | `remove_retired_d1_sync_machinery`, `api_exec_fixed_search_path`, `drop_legacy_archive_tables_after_backup`, `chat_messages_hash_partitioned_by_thread`, `send_chat_message_no_seq_gap_on_duplicate`, `content_moderation_keyword_scanner_and_ai_queue` |

Export exact SQL with `supabase db pull` (CLI) before relying on this folder for rebuilds.

| 20261209102529 | `fix_staff_escrow_dispute_records` |
| 20261209102538 | `supabase_marketplace_listing_compatibility_views` |
| 20261209102659 | `extend_escrow_reconcile_to_service_orders` |
| 20261209102933 | `marketplace_view_exposes_active_boost_state` |
| 20261209103200 | `marketplace_product_type_preserves_digital_categories` |
| 20261209103630 | `boost_campaign_engine_and_reporting` |
| 20261209103737 | `boost_campaign_targeting_and_expiration` |
| 20261209104704 | `paused_boost_campaigns_stop_all_boost_placements` |
| 20261209110000 | `boost_campaign_sync_handles_nullable_charge_windows` |
| 20261209111500 | `attribute_released_orders_to_boost_campaigns` |
| 20261209130620 | `dedicated_escrow_reconciliation_runner` |
| 20261209174935 | `centralized_notification_center_and_event_triggers` — unified notification metadata, preferences, private outbox, and cross-app event triggers |
| 20261209175944 | `extend_notifications_to_marketplace_and_financial_events` — marketplace favorites and wallet balance alerts, plus channel preferences |
| 20261209182618 | `expand_cross_app_notification_event_coverage` — listing moderation, referrals, boost campaigns, order disputes and account moderation notifications |
