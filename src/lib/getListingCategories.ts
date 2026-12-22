import { supabase } from './supabase';

export async function getListingCategories(): Promise<Array<{
  id: string; slug: string; display_name: string; icon: string | null;
  listing_type: 'product' | 'service' | 'both'; section: string; display_order: number;
}>> {
  const { data, error } = await supabase
    .from('listing_categories')
    .select('id,slug,display_name,icon,listing_type,section,display_order')
    .eq('status', 'active')
    .is('parent_id', null)
    .order('display_order', { ascending: true });

  if (error) throw new Error(`Could not load categories: ${error.message}`);

  return (data || []).map((row) => ({
    id: row.id,
    slug: row.slug,
    display_name: row.display_name,
    icon: row.icon || null,
    listing_type: row.listing_type === 'service' || row.listing_type === 'both'
      ? row.listing_type
      : 'product',
    section: row.section || (row.listing_type === 'service' ? 'services' : 'physical'),
    display_order: row.display_order ?? 0,
  }));
}
