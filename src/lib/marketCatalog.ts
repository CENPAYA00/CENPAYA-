import { supabase } from './supabase';
import { supabaseApiRequest } from './supabaseApi';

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

/** Attach public seller profiles to cards without exposing private user-table reads. */
export async function hydrateMarketSellers<T extends { seller_id?: string | null; merchant_id?: string | null }>(rows: T[]) {
  const sellerIds = [...new Set(rows.map(row => row.seller_id || row.merchant_id).filter((id): id is string => Boolean(id)))];
  const profiles = await Promise.all(sellerIds.map(async id => {
    try {
      const result = await supabaseApiRequest<{ data: any }>(`/api/profiles/${encodeURIComponent(id)}`);
      return [id, result.data] as const;
    } catch (error) {
      console.warn('[Market] Could not load seller profile:', id, error);
      return [id, null] as const;
    }
  }));
  const byId = new Map(profiles);
  return rows.map(row => {
    const sellerId = row.seller_id || row.merchant_id || null;
    return { ...row, seller_id: sellerId, seller: sellerId ? byId.get(sellerId) || null : null };
  });
}
