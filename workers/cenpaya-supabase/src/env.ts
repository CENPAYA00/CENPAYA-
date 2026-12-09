export interface Env {
  CENPAYA_ORIGIN?: string;
  CENPAYA_ORIGINS?: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_JWT_ALGORITHM?: string;
  SUPABASE_JWT_SECRET?: string;
  SUPABASE_JWT_PRIVATE_JWK?: string;
  SUPABASE_JWT_KID?: string;
  PAYMENT_ENVIRONMENT?: string;
  INTERNAL_CALL_SECRET?: string;
  ESCROW_INTERNAL_SECRET?: string;
}
