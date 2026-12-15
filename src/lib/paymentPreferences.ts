import { supabase } from './supabase';
import { listCountries } from './countries';

export async function getMyPaymentPreferences() {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error('Please sign in again.');
  const [{ data: profile, error: profileError }, countries] = await Promise.all([
    supabase.from('users')
      .select('username,country_iso,phone,momo_number,momo_provider')
      .eq('id', authData.user.id)
      .maybeSingle(),
    listCountries(),
  ]);
  if (profileError) throw new Error(profileError.message);
  if (!profile) throw new Error('Your payment profile could not be found.');
  return { profile, countries };
}

export async function saveMyPaymentPreferences(input: {
  country_iso: string;
  momo_number: string;
  momo_provider: string;
}) {
  const { data, error } = await supabase.rpc('update_my_payment_preferences', {
    p_country_iso: input.country_iso.trim().toUpperCase(),
    p_momo_number: input.momo_number,
    p_momo_provider: input.momo_provider.trim().toLowerCase(),
  });
  if (error) throw new Error(error.message);
  const result = data as { ok?: boolean; error?: string } | null;
  if (!result?.ok) throw new Error(result?.error || 'Could not save payment preferences.');
  return result;
}
