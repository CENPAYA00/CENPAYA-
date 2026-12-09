# cenpaya-feed

**Responsibility:** Feed Engine — organic ranking, discovery, personalization, trending content, pagination and sponsored placement eligibility.

**Existing source to extract/reuse:** `api-worker/src/search.ts`, feed/discovery queries currently coupled to `api-worker/src/community.ts` and `api-worker/src/social.ts`.

**New engine work required:** Define ranking inputs, freshness, deduplication, pagination and explainable sponsored-placement rules. Boost campaign eligibility comes from `cenpaya-growth`; this Worker decides placement alongside organic ranking and labels sponsored results. Do not trust cache as the source of truth.
