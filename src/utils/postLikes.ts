import { supabase } from '../lib/supabase';

export async function hasLikedPost(postId: string, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('post_reactions')
    .select('post_id')
    .eq('post_id', postId)
    .eq('user_id', userId)
    .eq('reaction_type', 'like')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function togglePostLike(postId: string, userId: string, currentlyLiked: boolean): Promise<boolean> {
  if (!userId) return false;
  const query = supabase.from('post_reactions');
  const result = currentlyLiked
    ? await query.delete().eq('post_id', postId).eq('user_id', userId).eq('reaction_type', 'like')
    : await query.insert({ post_id: postId, user_id: userId, reaction_type: 'like' });
  if (result.error) {
    console.warn('Could not update post reaction', result.error);
    return false;
  }
  return true;
}

export async function getLikesForPosts(postIds: string[], userId: string): Promise<Set<string>> {
  if (!postIds.length || !userId) return new Set();
  const { data, error } = await supabase
    .from('post_reactions')
    .select('post_id')
    .eq('user_id', userId)
    .eq('reaction_type', 'like')
    .in('post_id', postIds);
  if (error) throw new Error(error.message);
  return new Set((data || []).map(row => row.post_id));
}
