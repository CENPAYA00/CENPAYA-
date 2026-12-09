# cenpaya-jobs

**Responsibility:** Scheduled jobs, queue consumers, payment/escrow reconciliation orchestration, moderation scans, media retention and database maintenance.

**Existing source to extract:** Scheduled handler in `api-worker/src/index.ts`; `api-worker/src/supabase-maintenance.ts`; scheduled handler and `worker/src/database.ts`; queue processors exported by `api-worker/src/video.ts`, `api-worker/src/video-lifecycle.ts` and `api-worker/src/moderation.ts`.

**Gap to resolve:** Inventory every current cron and queue binding before moving schedules. Ensure jobs are idempotent, observable and safe to retry. Do not enable new production cron triggers during code organization.
