import { supabase } from '../lib/supabase';
import { supabaseAuth } from '../lib/supabaseAuth';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabaseAuth.auth.getUser();
  if (error || !data.user) throw new Error('Please sign in to continue.');
  return data.user.id;
}

export async function followUser(targetId: string) {
  if (!targetId) throw new Error('A target user is required');
  const followerId = await currentUserId();
  if (followerId === targetId) throw new Error('You cannot follow your own account.');
  const { error } = await supabase.from('user_follows').upsert(
    { follower_id: followerId, following_id: targetId },
    { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
}

export async function unfollowUser(targetId: string) {
  const followerId = await currentUserId();
  const { error } = await supabase.from('user_follows')
    .delete().eq('follower_id', followerId).eq('following_id', targetId);
  if (error) throw new Error(error.message);
}

export async function isFollowing(targetId: string): Promise<boolean> {
  const followerId = await currentUserId();
  const { data, error } = await supabase.from('user_follows')
    .select('following_id').eq('follower_id', followerId).eq('following_id', targetId).maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function getFollowerCount(userId: string): Promise<number> {
  const { count, error } = await supabase.from('user_follows')
    .select('follower_id', { count: 'exact', head: true }).eq('following_id', userId);
  if (error) throw new Error(error.message);
  return count || 0;
}

export async function getFollowingCount(userId: string): Promise<number> {
  const { count, error } = await supabase.from('user_follows')
    .select('following_id', { count: 'exact', head: true }).eq('follower_id', userId);
  if (error) throw new Error(error.message);
  return count || 0;
}
