# CenPaya AI read-only Supabase endpoint

This Edge Function accepts a Supabase Auth access token, validates it directly with Supabase Auth, derives the caller's user ID from that verified session, and returns a narrowly allowlisted set of the caller's own account information.

## Runtime configuration

Supabase supplies `SUPABASE_URL`. Configure:
- `SUPABASE_ANON_KEY` for validating access tokens through Supabase Auth.
- `SUPABASE_SECRET_KEYS` with the server-side secret key (preferred), or the legacy `SUPABASE_SERVICE_ROLE_KEY` until key migration is complete.

The server-side key is used only inside this Edge Function. Never put it in Git, browser code, or Cloudflare Worker variables.

## Supported read intents

- `wallet`: the signed-in member's wallet and currency balances.
- `transactions`: the member's own payment ledger and wallet history.
- `marketplace_orders`: orders where the member is the buyer or seller.
- `service_orders`: freelance orders where the member is the buyer or seller.
- `subscriptions`: the member's memberships and subscription payment history.
- `support_tickets`: the member's tickets and their ticket messages.
- `profile`: a limited set of the member's own account-status fields.

The implementation uses fixed table/column allowlists, fixed read intents, owner filters, bounded result counts, GET-only database requests, and no business-data writes or financial actions.

## Deployment

Source and configuration are committed for review. Deploy only when the required Supabase secrets are configured and deployment is authorized.
