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
  free_boost_tier?: string;
  free_boost_duration_hours?: number;
  month_key?: string;
  claimed_at?: string | null;
  expires_at?: string | null;
  error?: string;
};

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

export type MyBoostCampaign = {
  id: string;
  listing_id: string;
  tier_code: string;
  amount: number;
  currency_code: string;
  ends_at: string;
  status: string;
  created_at: string;
};

export async function listMyBoostTargets(): Promise<{ listings: any[]; campaigns: MyBoostCampaign[] }> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error('Sign in to view your boost targets.');
  const userId = authData.user.id;

  const [products, services, campaigns] = await Promise.all([
    supabase.from('listings').select('*').eq('seller_id', userId).eq('listing_type', 'product').is('removed_at', null).order('created_at', { ascending: false }).limit(100),
    supabase.from('listings').select('*').eq('seller_id', userId).eq('listing_type', 'service').is('removed_at', null).order('created_at', { ascending: false }).limit(100),
    (supabase as any).from('boost_campaigns')
      .select('id,listing_id,tier_code,amount,currency_code,ends_at,status,created_at')
      .eq('owner_user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);
  if (products.error) throw new Error(products.error.message);
  if (services.error) throw new Error(services.error.message);
  if (campaigns.error) throw new Error(campaigns.error.message);

  return {
    listings: [...(products.data ?? []), ...(services.data ?? [])],
    campaigns: (campaigns.data ?? []) as MyBoostCampaign[],
  };
}

export async function updateMyBoostCampaign(campaignId: string, status: 'active' | 'paused') {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error('Sign in to manage your boost campaign.');
  const { data, error } = await (supabase as any).from('boost_campaigns')
    .update({ status })
    .eq('id', campaignId)
    .eq('owner_user_id', authData.user.id)
    .select('id,status')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Campaign not found or no longer editable.');
  return data;
}
