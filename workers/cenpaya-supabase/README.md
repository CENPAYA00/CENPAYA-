# cenpaya-supabase

This is the private financial Cloudflare Worker and the only owner of financial operations. Its deployed Cloudflare name is `cenpaya-supabase`.

It owns payment provider adapters, wallet and ledger operations, deposits and withdrawals, escrow settlement, subscriptions, referrals/rewards, boosts and financial administration. Marketplace listings and order/escrow lifecycle orchestration run in `cenpaya-app`; all payment authorization, balance changes and settlement remain here. The protected `/internal/escrow/reconcile` endpoint accepts only the shared `ESCROW_INTERNAL_SECRET` from the App Worker service binding and invokes the payment-worker-authorized `worker_run_escrow_reconciliation()` RPC. Payment provider keys must not be configured on any other Worker.

No SQL migration is applied by deploying this Worker. Apply database migrations separately through the approved Supabase process.
