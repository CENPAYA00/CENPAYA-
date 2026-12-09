# cenpaya-cache

**Responsibility:** Cache policy, KV/Redis coordination, invalidation, ephemeral counters, abuse/rate-limit support and cache observability.

**Existing source/config to extract:** KV and optional Upstash Redis binding/secret contracts documented in `api-worker/wrangler.toml`; cache invalidation is currently described as driven from the Supabase outbox.

**New implementation required:** There is not yet a clearly isolated cache Worker module in the restored source. Define key namespaces, TTLs, invalidation events and failure behavior before implementation. Prefer direct KV bindings for hot paths where appropriate; do not funnel every cache read through this Worker.

**Safety:** Cache is disposable and never authoritative for balances, payments, escrow ownership, roles or permissions.
