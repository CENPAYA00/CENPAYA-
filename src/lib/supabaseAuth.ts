import { createClient } from '@supabase/supabase-js';

const url = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const supabaseAuthReady = Boolean(url && anonKey);

/**
 * Sign-in client. Supabase Auth handles sign-up, login, Google and password reset.
 * The session lives in this browser (no cross-site cookie), and its access token is sent to the D1 Worker as the Bearer token.
 */
export const supabaseAuth = createClient(
  supabaseAuthReady ? url : 'https://placeholder.supabase.co',
  supabaseAuthReady ? anonKey : 'placeholder-anon-key',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'cenpaya-auth' } },
);

export function authConfigError(): string | null {
  return supabaseAuthReady ? null : 'Sign-in is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and rebuild.';
}
