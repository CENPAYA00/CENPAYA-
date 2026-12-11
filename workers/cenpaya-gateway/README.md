# cenpaya-gateway

**Responsibility:** The only public API entry point for browser/mobile clients. It applies shared CORS and edge rate limits, validates public origins, and routes requests through five private Cloudflare Service Bindings.

**Private services:** `cenpaya-auth`, `cenpaya-social`, `cenpaya-commerce`, `cenpaya-platform` and `cenpaya-supabase` (Financial).

**Routing contract:** Every public API route must have an explicit owner in `src/routes.ts`. Unknown routes return a JSON 404. There is no legacy API service binding or fallback path.

**Frontend configuration:** Set `VITE_CENPAYA_GATEWAY_URL` to the deployed Gateway URL. Do not expose individual domain Worker URLs to the browser.

**Deployment:** Copy the existing secrets and resource bindings to the consolidated services, deploy and smoke-test all five private services, then deploy or switch production traffic to the Gateway. GitHub commits do not deploy Cloudflare Workers or configure dashboard bindings/secrets.

**Security:** Private Workers use `workers_dev = false` and are reached through Service Bindings. Remove any old direct Cloudflare routes after cutover. Apply Cloudflare edge rate limiting and application-specific quotas; a gateway does not replace Cloudflare's network DDoS protection.
