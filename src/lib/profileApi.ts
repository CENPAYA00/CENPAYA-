import { supabaseApiRequest } from './supabaseApi';
import { supabase } from './supabase';
import { getMyMarketplaceListings } from './marketplaceDirect';
import { compressImage } from '../utils/compressImage';

export async function loadProfileData(currentUser: any) {
  const [listingsResult, servicesResult] = await Promise.all([
    getMyMarketplaceListings(currentUser.id, 'products').then(data => ({ data })).catch(() => ({ data: [] as any[] })),
    getMyMarketplaceListings(currentUser.id, 'services').then(data => ({ data })).catch(() => ({ data: [] as any[] })),
  ]);

  return {
    listings: listingsResult.data || [],
    services: servicesResult.data || [],
  };
}

export async function uploadProfileMedia(userId: string, file: File, kind: 'avatar' | 'cover') {
  const compressed = await compressImage(file, {
    maxDimension: kind === 'cover' ? 1400 : 800,
  });

  if (kind === 'avatar') {
    const path = `${userId}/avatar-${Date.now()}.jpg`;

    const { error: uploadErr } = await supabase.storage
      .from('avatars')
      .upload(path, compressed, { contentType: 'image/jpeg', upsert: false });

    if (uploadErr) {
      throw new Error(`Storage upload failed: ${uploadErr.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(path);
    const fallbackUrl = publicUrlData?.publicUrl || null;

    const { data: rpcData, error: rpcErr } = await (supabase as any).rpc('set_my_avatar', { p_path: path });

    if (rpcErr) {
      console.error('[Profile] set_my_avatar failed:', rpcErr);
      throw new Error(`Avatar could not be saved to your profile: ${rpcErr.message}`);
    }

    let resolvedUrl: string | null = null;
    if (typeof rpcData === 'string') resolvedUrl = rpcData;
    else if (rpcData && typeof rpcData === 'object') {
      resolvedUrl = (rpcData as any).url || (rpcData as any).avatar_url || null;
    }
    resolvedUrl = resolvedUrl || fallbackUrl;
    if (!resolvedUrl) throw new Error('Avatar was uploaded but no permanent URL was returned');

    // Keep the App Worker profile mirror in sync; all screens read this profile record.
    const synced = await supabaseApiRequest<{ user: any }>('/api/me/profile', {
      method: 'PATCH',
      body: JSON.stringify({ avatar_url: resolvedUrl }),
    });
    if (!synced?.user?.avatar_url) {
      throw new Error('Avatar was stored but your profile could not be updated. Please try again.');
    }
    return synced.user.avatar_url;
  }

  const form = new FormData();
  form.append('file', compressed, compressed.name || 'cover.jpg');
  form.append('kind', kind);
  const result = await supabaseApiRequest<{ url: string }>('/api/me/media', {
    method: 'POST',
    body: form,
  });
  if (!result?.url) throw new Error('Cover upload failed: no URL returned');
  return result.url;
        }
