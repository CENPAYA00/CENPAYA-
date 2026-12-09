# cenpaya-growth

**Responsibility:** Referrals, subscriptions, advertising campaigns and the Boosting Engine.

**Existing source to extract:** `api-worker/src/referrals.ts`; boost/subscription/ad campaign routes currently split between `api-worker/src/marketplace.ts` and `worker/src/payments.ts`/ `worker/src/routes.ts`, subject to route and RPC audit.

**Boosting Engine:** Own campaign creation, approval, budget/duration/targeting, activation/expiry and performance accounting. Payment verification remains with `cenpaya-supabase`; feed ranking/placement remains with `cenpaya-feed`. Sponsored content must be labelled and must not secretly replace organic ranking.
