# cenpaya-commerce

Private Worker for marketplace, growth and escrow request orchestration.

The entry point imports the existing Marketplace, Growth and Escrow handlers as internal modules. This preserves their current route logic while reducing the number of deployed Workers.

## Responsibilities

- Marketplace listings, products, service listings and order workflows.
- Referrals, boosts, subscriptions and ads.
- Product/service escrow request validation and lifecycle routing.
- Private marketplace order-event handling.

## Financial boundary

The Worker uses the private `FINANCIAL` Service Binding to `cenpaya-supabase`. Financial remains the only authority for wallet balances, ledger changes, payment authorization and escrow settlement. Commerce must never write balances directly.

## Required configuration

- Supabase URL, service-role key and anon key.
- Private `FINANCIAL` Service Binding.
- Existing R2 `MEDIA_BUCKET` and `MEDIA_URL_SIGNING_SECRET` for marketplace media.
- `GEMINI_API_KEY` for listing AI indicators.
- `ESCROW_INTERNAL_SECRET` for protected reconciliation paths.
- Preserve existing internal-call secrets where used.

Do not expose this Worker with a public route or workers.dev URL.
