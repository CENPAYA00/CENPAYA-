# cenpaya-social

**Responsibility:** User profiles, follows, social graph, community posts and social interactions.

**Existing source to extract:** `api-worker/src/profiles.ts`, `api-worker/src/social.ts`, `api-worker/src/community.ts`, profile-related helpers from `api-worker/src/marketplace.ts` only after route/dependency audit.

**Compatibility:** Preserve existing Supabase tables/RPCs, RLS behavior, request paths and response shapes. Do not import the older D1-dependent frontend snapshot.
