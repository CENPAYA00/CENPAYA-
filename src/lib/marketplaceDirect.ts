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
    .from('marketplace_categories')
    .select('id,slug,name,icon,category_type,section,position,status,parent_id')
    .eq('status', 'active')
    .is('parent_id', null)
    .order('position', { ascending: true });

  if (error) throw new Error(`Could not load categories: ${error.message}`);

  return (data || []).map((row: any) => {
    const isService = row.category_type === 'service';
    const mappedType = isService ? 'service' : 'product';
    const mappedSection = row.section || (isService ? 'services' : 'physical');
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      display_name: row.name,
      category_type: mappedType,
      listing_type: mappedType,
      section: mappedSection,
      position: row.position ?? 0,
      display_order: row.position ?? 0,
      icon: row.icon || null,
    };
  });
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
    price: row.price_amount ?? row.price ?? 0,
    category: row.category_label ?? row.category ?? null,
    location_city: row.city ?? row.location_city ?? null,
    location_region: row.region ?? row.location_region ?? null,
  };
}

export async function getMyMarketplaceListings(
  userId: string,
  kind: 'products' | 'services' = 'products',
) {
  if (!userId) throw new Error('Please sign in again.');

  let query = supabase
    .from('marketplace_listings' as any)
    .select('*')
    .eq('seller_id', userId)
    .is('deleted_at', null)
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
  const { data, error } = await supabase
    .from('marketplace_listings' as any)
    .insert({ ...values, id: crypto.randomUUID(), seller_id: userId })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  if (!data?.id) throw new Error('The listing was created but its ID was not returned.');
  return data;
}
