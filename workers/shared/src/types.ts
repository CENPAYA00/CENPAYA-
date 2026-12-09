import type { SupabaseDatabase } from "./supabase-db.js";
export type User = {
  id: string; username: string | null; display_name: string;
  email: string | null; phone: string | null; email_verified: number;
  phone_verified: number; is_premium?: number; role: string; account_status: string;
  banned: number; onboarding_completed?: number;
};
export interface Env {
  /** Supabase-backed PostgreSQL adapter, set by index.ts per invocation. */
  DB: SupabaseDatabase;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ALLOWED_ORIGINS: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY?: string;
  SESSION_TTL_SECONDS?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
  FRONTEND_URL?: string;
  AI_SEARCH_NAME?: string;
  CENPAYA_API?: Fetcher;
  GROWTH?: Fetcher;
  FEED?: Fetcher;
  ESCROW?: Fetcher;
  AI?: { autorag: (name: string) => { search: (options: Record<string, unknown>) => Promise<unknown> }; run?: (model: string, input: Record<string, unknown>, options?: Record<string, unknown>) => Promise<unknown> };
  AI_ASSISTANT_MODEL?: string;
  AI_ASSISTANT_GATEWAY?: string;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  GEMINI_PROJECT_NUMBER?: string;
  SUPABASE_AI_READ_URL?: string;
  CACHE?: KVNamespace;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  INTERNAL_CALL_SECRET?: string;
  SUPABASE_AI_HMAC_SECRET?: string;
  MEDIA_BUCKET?: R2Bucket;
  MEDIA_URL_SIGNING_SECRET?: string;
  VIDEO_PROCESSOR?: Fetcher;
  VIDEO_PROCESSOR_URL?: string;
  VIDEO_PROCESSOR_TOKEN?: string;
}
