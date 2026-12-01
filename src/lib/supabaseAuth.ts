import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const url = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const supabaseAuthReady = Boolean(url && anonKey);

/**
 * Sign-in client. Supabase Auth handles sign-up, login, Google and password reset.
 * The session lives in this browser and authenticates Supabase Data API and Edge Function requests.
 */
export const supabaseAuth = createClient<Database>(
  supabaseAuthReady ? url : 'https://placeholder.supabase.co',
  supabaseAuthReady ? anonKey : 'placeholder-anon-key',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'cenpaya-auth' } },
);

export function authConfigError(): string | null {
  return supabaseAuthReady ? null : 'Sign-in is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and rebuild.';
}
