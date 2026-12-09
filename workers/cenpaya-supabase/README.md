# cenpaya-supabase

**Responsibility:** Existing financial Worker identity. Payment provider adapters, wallet/payment operations, deposits, withdrawals, subscriptions payment processing and financial RPC orchestration.

**Existing source to extract:** `worker/src/payments.ts`, `worker/src/dynamic-gateway.ts`, `worker/src/database.ts`, `worker/src/supabase.ts`, identity/JWT helpers as required. Existing deployed-name/config compatibility is in `worker/wrangler.toml` (currently `cenpaya-supabase-worker` in this restored tree).

**Critical boundary:** Keep money-side logic intact. No changes to balances, ledger, provider credentials, fees, wallet/escrow RPCs, payment callbacks or production secrets during structural extraction. Provider support must be verified individually; do not assume an adapter exists merely because a provider is listed in configuration.
