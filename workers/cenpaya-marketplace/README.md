# cenpaya-marketplace

**Responsibility:** Marketplace listings, catalog operations, seller/buyer workflows, search-facing catalog APIs and order/checkout orchestration.

**Existing source to extract:** `api-worker/src/marketplace.ts`, `api-worker/src/order-workflows.ts`, marketplace-related portions of `worker/src/routes.ts` after endpoint-level separation.

**Boundary:** This Worker may initiate checkout but must not own provider settlement, wallet ledger writes or escrow release. Preserve checkout idempotency and existing Supabase RPC contracts.
