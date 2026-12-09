# cenpaya-supabase

This is the existing financial Cloudflare Worker package, moved intact from `worker/`. Its deployed Cloudflare name remains `cenpaya-supabase-worker` to avoid an unapproved production rename.

It owns the existing payment provider adapters, wallet/payment endpoints and the authoritative product/service escrow settlement RPCs. The dedicated `cenpaya-escrow` Worker validates and orchestrates lifecycle requests, while this Worker remains the only payment/ledger mutation authority. The protected `/internal/escrow/reconcile` endpoint accepts only the shared `ESCROW_INTERNAL_SECRET` from the private Escrow service binding and invokes the payment-worker-authorized `worker_run_escrow_reconciliation()` RPC.

All SQL migrations, tests, package scripts, TypeScript configuration and Wrangler settings from the original `worker/` package were moved with it. No SQL migration was applied to Supabase.
