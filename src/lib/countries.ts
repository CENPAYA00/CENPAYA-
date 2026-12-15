import { supabase } from './supabase';

export type SupportedCountry = {
  country_iso: string;
  country_code: string;
  code: string | null;
  name: string;
  phone_prefix: string;
  currency_code: string;
  currency_value_in_xaf: number;
  flag_emoji: string | null;
  regions: string[];
  enabled_methods: string[];
  is_active: boolean;
  status: string;
};

export async function listCountries(): Promise<SupportedCountry[]> {
  const { data, error } = await supabase
    .from('supported_countries')
    .select('country_iso, country_code:country_iso, code, name, phone_prefix, currency_code, currency_value_in_xaf, flag_emoji, regions, enabled_methods, is_active')
    .eq('is_active', true)
    .order('name');
  if (error) throw new Error(error.message);
  return (data ?? []).map((country: any) => ({ ...country, status: country.is_active ? 'active' : 'inactive' })) as SupportedCountry[];
}
