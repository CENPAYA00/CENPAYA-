# cenpaya-admin

**Responsibility:** Admin APIs, moderation, support tickets, staff/vice-admin workspace and operational controls.

**Existing source to extract:** `api-worker/src/admin.ts`, `api-worker/src/moderation.ts`, `api-worker/src/team-workspace.ts`; admin/support portions of `worker/src/routes.ts` after separation.

**Compatibility:** Preserve current owner/super-admin and staff role/permission enforcement, audit records, moderation queue behavior and Supabase RLS/RPC contracts. Keep current frontend Admin pages and Supabase auth intact.
