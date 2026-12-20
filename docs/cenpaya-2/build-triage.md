# Build failure triage and staging gate

Latest PR #8 check summary inspected: Cloudflare Pages, cenpaya-app, cenpaya-auth, cenpaya-supabase, and frontend/build jobs all reported failure. The GitHub check summary does not contain the compiler or Cloudflare deployment error lines. **No root cause can be asserted from these statuses alone.**

## Evidence required before fixes

1. Open the GitHub Actions `frontend` and `build` failed job logs. Capture the first failed `npm ci`, `node --test`, `tsc`, or `vite build` step and its exact error line, redacting tokens.
2. Open Cloudflare build logs separately for Pages and each Worker. Capture command, working directory, Wrangler configuration path and the first failure line.
3. Compare build settings and runtime bindings to the relevant Worker directory; do not modify secrets or deploy to production as a diagnostic.
4. Retry isolated checks only after a confirmed source or configuration fix.

## Test scope

- `tests/cenpaya2-contracts.test.mjs` validates source-level separation of Home, Reels and follower pages. It is not a rendered UI test.
- `tests/cenpaya2-staging-smoke.test.mjs` performs **GET only** for `/home`, `/reels`, `/login` against an explicitly configured HTTPS staging URL, refusing known production hosts. The workflow is manual and requires GitHub environment `staging` variable `CENPAYA_STAGING_URL`.
- SPA fallback can return HTML 200 even when a client route is broken. Browser-based rendered UI and authenticated profile route tests remain required before release.
- Do not run payment, withdrawal, boost or migration operations against live data.

## Release decision

Do not merge or deploy PR #8 while builds are failing. Staging smoke passing alone does not override this gate.
