# cenpaya-control

**Responsibility:** Platform-wide configuration, country and fee policy, feature flags, provider enablement policy and safe configuration reads/writes.

**Existing source to extract:** Configuration/admin RPC routes currently mixed into `worker/src/routes.ts`; country configuration documentation in `docs/CLOUDFLARE_COUNTRY_CONFIGURATION_ROLLOUT.md`.

**Boundary:** Provider enablement/configuration policy belongs here; payment execution and secret consumption remain with the financial Worker. Any fee-policy changes require explicit approval and must preserve existing database constraints and audit trails.
