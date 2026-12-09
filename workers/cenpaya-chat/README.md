# cenpaya-chat

**Responsibility:** Chat API authorization, conversation membership, message operations and chat-specific moderation hooks.

**Existing source to extract:** Chat-related routes/helpers currently coupled to `api-worker/src/community.ts` and `api-worker/src/social.ts`, plus current frontend Supabase Realtime usage discovered during endpoint mapping.

**Gap to resolve before deployment:** There is no clearly isolated chat Worker module in the restored Worker packages. Identify all frontend chat calls, RLS policies and Realtime channel contracts before extracting. Supabase Realtime remains the live transport where currently used.
