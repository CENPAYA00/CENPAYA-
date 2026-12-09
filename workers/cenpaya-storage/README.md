# cenpaya-storage

**Responsibility:** Private R2 media access, upload/download authorization, media metadata, video processing lifecycle and retention.

**Existing source to extract:** `api-worker/src/media.ts`, `api-worker/src/video.ts`, `api-worker/src/video-lifecycle.ts`; R2 binding contract currently documented in `api-worker/wrangler.toml`.

**Compatibility:** Preserve private-bucket behavior, signed URL validation, video limits, retention rules and current processor integration. Do not expose private R2 objects directly.
