import { supabaseAuth, supabaseAuthReady } from './supabaseAuth';
import type { Database } from './database.types';

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const supabaseConfig = {
  url: supabaseUrl,
  anonKey: supabaseAnonKey,
  ready: Boolean(supabaseUrl && supabaseAnonKey),
};

export function isSupabaseReady() {
  return supabaseAuthReady;
}

export function getSupabaseConfigError() {
  if (!supabaseAuthReady) {
    return 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in your environment variables.';
  }
  return null;
}

/**
 * All database and auth operations share the same persistent Supabase session.
 * The generated Database type is refreshed from the live project schema.
 */
export const supabase = supabaseAuth as typeof supabaseAuth & {
  from: ReturnType<typeof supabaseAuth.from>;
};
