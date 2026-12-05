# Supabase country configuration

Country metadata, supported payment methods, regional fees, currency conversion values, country-specific prices and activation state are stored in Supabase. Supabase is the sole source of truth; country changes do not synchronize to a second database.

## Admin workflow

1. Owner or Super Admin opens the country/region controls.
2. The financial Worker verifies the Supabase Auth token and admin permissions.
3. The Worker validates provider readiness and supported payment methods.
4. Approved changes are written through the existing Supabase country RPCs and tables.
5. The frontend and general API Worker read the same Supabase country configuration.

## Verification before activation

- Confirm the country row exists in `public.supported_countries`.
- Confirm its currency, phone prefix, regions and enabled payment methods.
- Confirm at least one active payment provider supports the country.
- Confirm the relevant top-up/payment route exists in the Supabase fee configuration.
- Keep the country inactive if any prerequisite is missing.

## Rollout safety

Do not use a second database projection or manual copy as a substitute for the Supabase admin workflow. Verify changes through the admin API and live Supabase rows. A GitHub commit or Wrangler dry run does not deploy a Worker or change production secrets/bindings; those are separate approved operations.
