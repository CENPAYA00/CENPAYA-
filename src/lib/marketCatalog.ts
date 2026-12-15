import { supabase } from './supabase';
export type MarketType = 'product' | 'service';
export async function searchMarket(type: MarketType, query = '', limit = 50) {
  const { data, error } = await supabase.rpc('market_search', {
    p_type: type, p_query: query, p_limit: limit,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as any[];
}
