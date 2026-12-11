# cenpaya-gateway

**Responsibility:** The only public API entry point for browser/mobile clients. Route requests to private domain Workers using Cloudflare Service Bindings; apply shared CORS, request validation, edge rate limits and abuse controls.

**Routing contract:** Every public API route must have an explicit owner in `src/routes.ts`. Unknown routes return a JSON 404. The Gateway has no legacy API service binding and no fallback path.

**Frontend configuration:** Set `VITE_CENPAYA_GATEWAY_URL` to the deployed Gateway URL. Do not expose individual domain Worker URLs to the browser.

**Deployment:** Deploy the domain Workers and configure all Gateway Service Bindings before deploying or switching production traffic to the Gateway. GitHub commits do not deploy Cloudflare Workers or configure dashboard secrets/bindings.

**Security:** Service Bindings keep domain Workers private. Apply Cloudflare edge rate limiting and application-specific quotas; a gateway does not replace Cloudflare's network DDoS protection.
