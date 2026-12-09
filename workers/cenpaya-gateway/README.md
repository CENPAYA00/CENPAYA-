# cenpaya-gateway

**Responsibility:** The only public API entry point for browser/mobile clients. Route requests to private Workers using Cloudflare Service Bindings; apply shared CORS, request validation, edge rate limits and abuse controls.

**Existing transition source:** `api-worker/src/index.ts` currently combines the public HTTP entry point with dispatch to all general API modules. `api-worker/wrangler.toml` currently names the deployed general API Worker `cenpaya-api`.

**Migration requirement:** First extract domain handlers into their owning Workers, then reduce this entry point to routing and shared edge policy. Keep legacy URL paths and response contracts compatible while routing internally. Do not rename or retire `cenpaya-api` or change public DNS until the replacement is tested and cutover is explicitly scheduled.

**Security:** Service Bindings should keep domain Workers private. Apply Cloudflare edge rate limiting and application-specific quotas; a gateway does not replace Cloudflare's network DDoS protection.
