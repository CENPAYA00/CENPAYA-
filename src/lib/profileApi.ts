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

    // set_my_avatar already updates public.users atomically. Do not make a second
    // authenticated Worker PATCH after the upload; that duplicate call can fail
    // with an expired API session even though the avatar was saved successfully.
    return resolvedUrl;
  }

  const path = `${userId}/cover-${Date.now()}.jpg`;
  const { error: uploadErr } = await supabase.storage
    .from('avatars')
    .upload(path, compressed, { contentType: 'image/jpeg', upsert: false });
  if (uploadErr) throw new Error(`Storage upload failed: ${uploadErr.message}`);

  const { data: rpcData, error: rpcErr } = await (supabase as any).rpc('set_my_cover', { p_path: path });
  if (rpcErr) throw new Error(`Cover could not be saved to your profile: ${rpcErr.message}`);

  const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(path);
  const resolvedUrl = (typeof rpcData === 'string' ? rpcData : (rpcData as any)?.url || (rpcData as any)?.cover_url) || publicUrlData?.publicUrl;
  if (!resolvedUrl) throw new Error('Cover was uploaded but no permanent URL was returned');
  return resolvedUrl;
}
