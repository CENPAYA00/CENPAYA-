# cenpaya-social

Private Worker for the social domain.

## Responsibilities

- User profiles, follows and social graph.
- Posts, community, groups and saved items.
- Social feed and feed-interest signals.
- Chat and community messaging.
- Notifications and push delivery.

The Chat and Feed implementations are internal modules under `modules/chat` and `modules/feed`. They are bundled into this Worker; they are not separate Workers and have no independent Wrangler deployment configurations.

## Scheduled maintenance

This Worker retains its four-hour cron (`0 */4 * * *`) for social integrity maintenance. It reconciles follower counters from the authoritative `user_follows` table. Email and phone verification delivery remain owned by `cenpaya-auth`.

Preserve existing Supabase tables/RPCs, RLS behavior, request paths and response shapes. Do not introduce D1 or a second identity source.
