# cenpaya-escrow

**Responsibility:** Escrow lifecycle orchestration, delivery evidence, dispute transitions, reconciliation requests and settlement workflow coordination.

**Existing source to extract:** Escrow-related endpoints are currently mixed into `worker/src/routes.ts` and `worker/src/payments.ts`; SQL/RPC behavior is represented by the existing `worker/sql/migrations/` and `supabase/migrations/` files.

**Critical boundary:** Preserve the existing database state machine, authorization, idempotency and audit trail. The Worker requests approved database transitions; it must never calculate or mutate balances from cache. Do not apply SQL migrations as part of this folder extraction.
