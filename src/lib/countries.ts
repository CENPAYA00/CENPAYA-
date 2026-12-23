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

const CAMEROON: SupportedCountry = {
  country_iso: 'CM', country_code: 'CM', code: 'CM', name: 'Cameroon',
  phone_prefix: '+237', currency_code: 'XAF', currency_value_in_xaf: 1,
  flag_emoji: '🇨🇲',
  regions: ['Adamawa', 'Centre', 'East', 'Far North', 'Littoral', 'North', 'Northwest', 'South', 'Southwest', 'West'],
  enabled_methods: ['mtn_momo', 'orange_money'], is_active: true, status: 'active',
};

const CAMEROON_CITIES: Record<string, string[]> = {
  Adamawa: ['Ngaoundéré', 'Tibati', 'Meiganga'],
  Centre: ['Yaoundé', 'Mbalmayo', 'Obala', 'Bafia', 'Mfou', 'Akonolinga', 'Nanga-Eboko', 'Ntui', 'Monatélé'],
  East: ['Bertoua', 'Abong-Mbang', 'Batouri', 'Yokadouma', 'Garoua-Boulaï'],
  'Far North': ['Maroua', 'Kousséri', 'Mokolo', 'Yagoua', 'Kaélé', 'Mora'],
  Littoral: ['Douala', 'Edéa', 'Nkongsamba', 'Dibombari', 'Manjo'],
  North: ['Garoua', 'Guider', 'Figuil', 'Pitoa', 'Poli'],
  Northwest: ['Bamenda', 'Kumbo', 'Wum', 'Ndop', 'Fundong'],
  South: ['Ebolowa', 'Kribi', 'Sangmélima', 'Ambam', 'Djoum'],
  Southwest: ['Buea', 'Limbe', 'Kumba', 'Tiko', 'Mamfe', 'Muyuka'],
  West: ['Bafoussam', 'Dschang', 'Mbouda', 'Foumban', 'Bandjoun', 'Bangangté'],
};

export async function listCountries(): Promise<SupportedCountry[]> {
  let rows: SupportedCountry[] = [];
  try {
    let query = supabase
      .from('supported_countries')
      .select('country_iso, country_code:country_iso, code, name, phone_prefix, currency_code, currency_value_in_xaf, flag_emoji, regions, enabled_methods, is_active');
    const { data, error } = await query.eq('is_active', true).order('name');
    if (error) throw error;
    rows = (data ?? []).map((country: any) => ({ ...country, status: country.is_active ? 'active' : 'inactive' })) as SupportedCountry[];
  } catch (error) {
    console.warn('[CenPaya] Supported country lookup failed; using Cameroon fallback.', error);
  }
  const cameroon = rows.find(country => (country.country_iso || country.country_code || country.code)?.toUpperCase() === 'CM');
  return [cameroon || CAMEROON];
}

export function getCountryCities(country: SupportedCountry, region: string): string[] {
  const stored = (country as any).cities?.[region];
  if (Array.isArray(stored) && stored.length) return stored;
  if (country.country_iso === 'CM' || country.code === 'CM') return CAMEROON_CITIES[region] || [];
  return [];
}
