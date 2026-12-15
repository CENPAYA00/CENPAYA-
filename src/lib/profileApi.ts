import { supabaseApiRequest } from './supabaseApi';
import { supabase } from './supabase';
import { getMyMarketplaceListings } from './marketplaceDirect';
import { compressImage } from '../utils/compressImage';

export async function loadProfileData(currentUser: any) {
  const [postsResult, listingsResult, servicesResult, socialResult] = await Promise.all([
    supabaseApiRequest<{ data: any[] }>('/api/posts/mine').catch(() => ({ data: [] as any[] })),
    getMyMarketplaceListings(currentUser.id, 'products').then(data => ({ data })).catch(() => ({ data: [] as any[] })),
    getMyMarketplaceListings(currentUser.id, 'services').then(data => ({ data })).catch(() => ({ data: [] as any[] })),
    supabaseApiRequest<{ data: any }>('/api/me/social-summary').catch(() => ({ data: {} as any })),
  ]);

  return {
    posts: (postsResult.data || []).map((post: any) => ({
      ...post,
      user_id: post.author_id || post.user_id,
      username: currentUser.username,
    })),
    listings: listingsResult.data || [],
    services: servicesResult.data || [],
    followerCount: socialResult.data?.followers_count || currentUser.followers_count || 0,
    followingCount: socialResult.data?.following_count || 0,
    likedPostIds: socialResult.data?.liked_post_ids || [],
    savedPostIds: socialResult.data?.saved_post_ids || [],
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
      .upload(path, compressed, { contentType: 'image/jpeg', upsert: true });

    if (uploadErr) {
      throw new Error(`Storage upload failed: ${uploadErr.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(path);
    const fallbackUrl = publicUrlData?.publicUrl || null;

    const { data: rpcData, error: rpcErr } = await supabase.rpc('set_my_avatar', { p_path: path });

    if (rpcErr) {
      console.warn('[Profile] set_my_avatar RPC error:', rpcErr);
      if (!fallbackUrl) throw new Error(`Avatar RPC failed: ${rpcErr.message}`);
      return fallbackUrl;
    }

    let resolvedUrl: string | null = null;
    if (typeof rpcData === 'string') resolvedUrl = rpcData;
    else if (rpcData && typeof rpcData === 'object') {
      resolvedUrl = (rpcData as any).url || (rpcData as any).avatar_url || null;
    }
    resolvedUrl = resolvedUrl || fallbackUrl;
    if (!resolvedUrl) throw new Error('set_my_avatar succeeded but returned no URL');
    return resolvedUrl;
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
