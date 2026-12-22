import { supabase } from './supabase';

export type ListingCategory = {
  id: string;
  slug: string;
  display_name: string;
  icon: string | null;
  listing_type: string;
  section: string | null;
  display_order: number;
  name: string;
  category_type: string;
  position: number;
};

export async function getListingCategories(): Promise<ListingCategory[]> {
  const { data, error } = await supabase
    .from('listing_categories')
    .select('id,slug,display_name,icon,listing_type,section,display_order')
    .eq('status', 'active')
    .is('parent_id', null)
    .order('display_order', { ascending: true });

  if (error) throw new Error(`Could not load categories: ${error.message}`);

  return (data || []).map((row) => ({
    ...row,
    name: row.display_name,
    category_type: row.listing_type,
    position: row.display_order,
  }));
}

function normalizeListing(row: any) {
  const parseJsonArray = (value: unknown): any[] => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };
  return {
    ...row,
    images: parseJsonArray(row.images_json ?? row.images),
    documents: parseJsonArray(row.documents_json ?? row.documents),
    price: row.price ?? 0,
    category: row.category ?? null,
    location_city: row.location_city ?? null,
    location_region: row.location_region ?? null,
  };
}

export async function getMyMarketplaceListings(
  userId: string,
  kind: 'products' | 'services' = 'products',
) {
  if (!userId) throw new Error('Please sign in again.');

  let query = supabase
    .from('listings')
    .select('*')
    .eq('seller_id', userId)
    .is('removed_at', null)
    .order('created_at', { ascending: false });

  query = kind === 'services'
    ? query.eq('listing_type', 'service')
    : query.neq('listing_type', 'service');

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []).map(normalizeListing);
}

export async function createMarketplaceListing(
  userId: string,
  values: Record<string, unknown>,
) {
  if (!userId) throw new Error('Please sign in again.');

  const {
    category_label,
    price_amount,
    country_code,
    region,
    city,
    ...rest
  } = values;

  const insertValues = {
    ...rest,
    category: category_label ?? null,
    price: price_amount ?? null,
    location_country: country_code ?? null,
    location_region: region ?? null,
    location_city: city ?? null,
    seller_id: userId,
  };

  const { data, error } = await supabase
    .from('listings')
    .insert(insertValues as any)
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  if (!data?.id) throw new Error('The listing was created but its ID was not returned.');
  return data;
}
