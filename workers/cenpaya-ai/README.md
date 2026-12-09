# cenpaya-ai

**Responsibility:** AI assistant, AI indicators, Gemini/AI Gateway calls, embeddings and vector retrieval.

**Existing source to extract:** `api-worker/src/ai-assistant.ts`, `api-worker/src/ai-indicator.ts`; AI binding and secret requirements from `api-worker/wrangler.toml`.

**Compatibility:** Keep provider credentials in Worker secrets, never source files. Vector results are advisory content, not authority for permissions, financial decisions or user identity.
