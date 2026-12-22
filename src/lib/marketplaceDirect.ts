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
    price: row.price ?? row.price_amount ?? 0,
    starting_price: row.price ?? row.price_amount ?? 0,
    category: row.category ?? row.category_label ?? null,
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

export async function getMarketplaceListingById(listingId: string) {
  if (!listingId) throw new Error('Listing not found.');
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('id', listingId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Listing not found.');
  return normalizeListing(data);
}

export async function getMarketplaceListingPackages(listingId: string, includeInactive = false) {
  if (!listingId) return [];
  let query = supabase
    .from('marketplace_listing_packages')
    .select('*')
    .eq('listing_id', listingId);
  if (!includeInactive) query = query.eq('is_active', true);
  const { data, error } = await query.order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map((row: any) => ({ ...row, price: row.price_amount, features: row.features_json || [] }));
}

export async function createMarketplaceListingPackage(
  listingId: string,
  values: { title: string; description?: string; price: number; delivery_days: number; revisions: number; features?: string[] },
) {
  if (!listingId) throw new Error('Service listing ID is required.');
  if (!values.title.trim() || !Number.isSafeInteger(values.price) || values.price <= 0) {
    throw new Error('Enter a valid service package title and price.');
  }
  const { data, error } = await supabase
    .from('marketplace_listing_packages')
    .insert({
      listing_id: listingId,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      price_amount: values.price,
      currency_code: 'XAF',
      delivery_days: Math.max(1, Math.trunc(values.delivery_days || 3)),
      revisions: Math.max(0, Math.trunc(values.revisions || 0)),
      features_json: values.features || [],
      sort_order: 0,
      is_active: true,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return { ...data, price: data.price_amount, features: data.features_json || [] };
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

  const categoryId = typeof values.category_id === 'string' ? values.category_id : null;
  let listingType = typeof values.listing_type === 'string' ? values.listing_type : '';
  if (listingType === 'product') {
    if (!categoryId) throw new Error('Choose a valid product category.');
    const { data: category, error: categoryError } = await supabase
      .from('listing_categories')
      .select('listing_type')
      .eq('id', categoryId)
      .eq('status', 'active')
      .maybeSingle();
    if (categoryError) throw new Error(categoryError.message);
    if (!category || !['physical', 'digital'].includes(category.listing_type)) {
      throw new Error('The selected category is not an active marketplace product category.');
    }
    listingType = category.listing_type;
  } else if (!['physical', 'digital', 'service'].includes(listingType)) {
    throw new Error('Choose a valid listing category.');
  }

  const insertValues = {
    ...rest,
    listing_type: listingType,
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
