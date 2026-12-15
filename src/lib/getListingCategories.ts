export async function getListingCategories(): Promise<Array<{
  id: string; slug: string; display_name: string; icon: string | null;
  listing_type: 'product' | 'service' | 'both'; section: string; display_order: number;
}>> {
  const { data, error } = await supabase
    .from('marketplace_categories')
    .select('id,slug,name,icon,category_type,section,position,status,parent_id')
    .eq('status', 'active')
    .is('parent_id', null)
    .order('position', { ascending: true });

  if (error) throw new Error(`Could not load categories: ${error.message}`);

  return (data || []).map((row: any) => ({
    id: row.id,
    slug: row.slug,
    display_name: row.name,
    icon: row.icon || null,
    listing_type: row.category_type === 'service' ? 'service' : 'product',
    section: row.section || (row.category_type === 'service' ? 'services' : 'physical'),
    display_order: row.position ?? 0,
  }));
}
