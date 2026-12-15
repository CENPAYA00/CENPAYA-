import { supabase } from './supabase';

async function requireUserId(preferredId?: string): Promise<string> {
  if (preferredId) return preferredId;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Please sign in again.');
  return data.user.id;
}

export async function getMyPostInteractionState(postId: string, userId?: string) {
  const id = await requireUserId(userId);
  const [liked, saved] = await Promise.all([
    supabase.from('post_reactions').select('post_id').eq('post_id', postId).eq('user_id', id).eq('reaction_type', 'like').maybeSingle(),
    supabase.from('post_bookmarks').select('post_id').eq('post_id', postId).eq('user_id', id).maybeSingle(),
  ]);
  if (liked.error) throw new Error(liked.error.message);
  if (saved.error) throw new Error(saved.error.message);
  return { liked: Boolean(liked.data), saved: Boolean(saved.data) };
}

export async function setPostLiked(postId: string, userId: string, liked: boolean): Promise<void> {
  if (!userId) throw new Error('Please sign in to like posts.');
  if (liked) {
    const { error } = await supabase.from('post_reactions')
      .upsert({ post_id: postId, user_id: userId, reaction_type: 'like' }, { onConflict: 'post_id,user_id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.from('post_reactions').delete()
    .eq('post_id', postId).eq('user_id', userId).eq('reaction_type', 'like');
  if (error) throw new Error(error.message);
}

export async function togglePostSaved(postId: string, userId?: string): Promise<boolean> {
  const id = await requireUserId(userId);
  const state = await getMyPostInteractionState(postId, id);
  const next = !state.saved;
  await setPostSaved(postId, id, next);
  return next;
}

export async function getMySavedPostIds(userId?: string): Promise<Set<string>> {
  const id = await requireUserId(userId);
  const { data, error } = await supabase.from('post_bookmarks').select('post_id').eq('user_id', id);
  if (error) throw new Error(error.message);
  return new Set((data || []).map(row => row.post_id));
}

export async function setPostSaved(postId: string, userId: string, saved: boolean): Promise<void> {
  if (!userId) throw new Error('Please sign in to save posts.');
  if (saved) {
    const { error } = await supabase.from('post_bookmarks')
      .upsert({ user_id: userId, post_id: postId }, { onConflict: 'user_id,post_id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return;
  }
  const [bookmarkResult, folderResult] = await Promise.all([
    supabase.from('post_bookmarks').delete().eq('user_id', userId).eq('post_id', postId),
    supabase.from('post_saved_folder_items').delete().eq('user_id', userId).eq('post_id', postId),
  ]);
  if (bookmarkResult.error) throw new Error(bookmarkResult.error.message);
  if (folderResult.error) throw new Error(folderResult.error.message);
}

export async function savePostToFolder(postId: string, folderId: string, userId?: string): Promise<void> {
  const id = await requireUserId(userId);
  const [bookmarkResult, folderResult] = await Promise.all([
    supabase.from('post_bookmarks')
      .upsert({ user_id: id, post_id: postId }, { onConflict: 'user_id,post_id', ignoreDuplicates: true }),
    supabase.from('post_saved_folder_items')
      .upsert({ user_id: id, folder_id: folderId, post_id: postId }, { onConflict: 'folder_id,post_id', ignoreDuplicates: true }),
  ]);
  if (bookmarkResult.error) throw new Error(bookmarkResult.error.message);
  if (folderResult.error) throw new Error(folderResult.error.message);
}
