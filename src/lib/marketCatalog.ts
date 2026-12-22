import { supabase } from './supabase';

export type MarketType = 'product' | 'service';

export async function searchMarket(type: MarketType, query = '', limit = 50) {
  let request = supabase
    .from('listings')
    .select('*')
    .eq('listing_type', type)
    .eq('status', 'active')
    .is('removed_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);

  const normalizedQuery = query.trim();
  if (normalizedQuery) request = request.ilike('title', `%${normalizedQuery}%`);

  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return (data ?? []) as any[];
}
