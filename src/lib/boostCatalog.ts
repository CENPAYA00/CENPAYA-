import { supabase } from './supabase';

export type BoostTier = {
  id: number;
  code: string;
  price: number;
  currency_code?: string;
  duration_days: number;
  scope: string;
  label: string;
  description: string;
};

export type BoostEligibility = {
  ok?: boolean;
  is_member?: boolean;
  is_subscriber?: boolean;
  free_boosts_enabled?: boolean;
  free_boosts_used?: number;
  free_boosts_remaining?: number;
  month_key?: string;
  claimed_at?: string | null;
  expires_at?: string | null;
  error?: string;
};

/**
 * Read-only RPCs. They use auth.uid() inside Supabase and are executable by
 * authenticated users only; the browser supplies no user id or privileged key.
 * Charging for a boost still goes through the financial Worker.
 */
export async function listBoostTiers(): Promise<BoostTier[]> {
  const { data, error } = await supabase.rpc('list_boost_tiers');
  if (error) throw new Error(`Could not load boost plans: ${error.message}`);
  return Array.isArray(data) ? (data as unknown as BoostTier[]) : [];
}

export async function getBoostEligibility(): Promise<BoostEligibility | null> {
  const { data, error } = await supabase.rpc('get_boost_eligibility');
  if (error) throw new Error(`Could not load boost eligibility: ${error.message}`);
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  return data as unknown as BoostEligibility;
}
