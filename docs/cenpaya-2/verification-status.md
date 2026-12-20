# Verification status

## Implemented on isolated branch
- Reusable accessible `AsyncStatus` component exists but is **not yet wired into Home or other screens**.
- Avatar helper throws when `set_my_avatar` RPC fails instead of reporting a public URL as success.
- Added Node source-contract smoke tests and GitHub Actions workflow that runs `npm ci`, `node --test`, and `npm run build` on the foundation branch.

## Limitations
- Source-contract tests inspect code patterns; they do **not** exercise Supabase, Cloudflare, React rendering, or wallet responses.
- Workflow creation does not mean a run has passed. Inspect PR #8 check runs before merge.
- Avatar RPC return shape and persisted profile state must be verified in staging.
- Wallet financial endpoints must be tested using staging and sandbox credentials only; do not invoke live POST requests as diagnostics.
- No production deployment, financial mutation, or database migration was performed.

## Next release gates
1. Integrate `AsyncStatus` into Home posts/videos with explicit errors and retry.
2. Add React component tests and mocked API tests, then staging E2E tests.
3. Review CI failures and fix them before merging PR #8.
4. Approve a separate staging deployment; production remains untouched until tests and authorization pass.
