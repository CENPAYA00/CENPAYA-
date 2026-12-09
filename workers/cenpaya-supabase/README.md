# cenpaya-supabase

This is the existing financial Cloudflare Worker package, moved intact from `worker/`. Its deployed Cloudflare name remains `cenpaya-supabase-worker` to avoid an unapproved production rename.

It owns the existing payment provider adapters, wallet/payment endpoints and the current mixed checkout/order/escrow/admin financial routes. Those mixed routes remain intact for compatibility; escrow and control facades route to this Worker until a separately tested extraction is possible.

All SQL migrations, tests, package scripts, TypeScript configuration and Wrangler settings from the original `worker/` package were moved with it. No SQL migration was applied to Supabase.
