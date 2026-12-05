import { supabaseApiRequest } from '../lib/supabaseApi';
import { PublicProfile } from '../types/PublicProfile';

export async function getPublicProfile(userId: string): Promise<PublicProfile | null> {
  try {
    const result = await supabaseApiRequest<{ data: PublicProfile }>(`/api/profiles/${encodeURIComponent(userId)}`);
    return result.data || null;
  } catch { return null; }
}
