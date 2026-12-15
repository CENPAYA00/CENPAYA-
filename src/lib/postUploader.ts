import { supabaseApiRequest } from './supabaseApi';
import { supabase } from './supabase';
import { compressImage } from '../utils/compressImage';

export type CreatePostInput = {
  userId: string;
  content: string;
  images: File[];
  documents: File[];
  videoFile: File | null;
  backgroundId: string | null;
  feeling: { kind: 'feeling' | 'activity'; option: { label: string; emoji: string } } | null;
  taggedUserIds: string[];
};

export type CreatePostResult =
  | { kind: 'post'; postId: string }
  | { kind: 'video'; videoId: string };

export async function createPost(input: CreatePostInput): Promise<CreatePostResult> {
  const { userId, content, images, documents, videoFile, backgroundId, feeling, taggedUserIds } = input;

  const urls: string[] = [];
  const imageRows: Array<{
    r2_object_key: string; mime_type: string; file_size_bytes: number;
    media_type: 'image'; position: number;
  }> = [];
  const attachmentRows: Array<{
    r2_object_key: string; original_name: string; mime_type: string; file_size_bytes: number;
  }> = [];

  for (const img of images) {
    const compressed = await compressImage(img);
    const form = new FormData();
    form.append('file', compressed, compressed.name || 'post-image.jpg');
    form.append('folder', 'posts');
    const uploaded = await supabaseApiRequest<any>('/api/posts/media', { method: 'POST', body: form });
    console.log('[CreatePost] image upload response:', uploaded);
    if (!uploaded?.url) throw new Error('Image upload failed: no url returned');
    const key = uploaded.key || uploaded.r2_object_key || uploaded.object_key || '';
    if (!key) throw new Error('Image upload failed: worker did not return a storage key');
    urls.push(uploaded.url);
    imageRows.push({
      r2_object_key: key,
      mime_type: compressed.type || img.type || 'image/jpeg',
      file_size_bytes: compressed.size,
      media_type: 'image',
      position: imageRows.length,
    });
  }

  for (const file of documents) {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('folder', 'posts');
    const uploaded = await supabaseApiRequest<any>('/api/posts/media', { method: 'POST', body: form });
    console.log('[CreatePost] doc upload response:', uploaded);
    if (!uploaded?.url) throw new Error('Document upload failed: no url returned');
    const key = uploaded.key || uploaded.r2_object_key || uploaded.object_key || '';
    if (!key) throw new Error('Document upload failed: worker did not return a storage key');
    attachmentRows.push({
      r2_object_key: key,
      original_name: file.name,
      mime_type: file.type || 'application/octet-stream',
      file_size_bytes: file.size,
    });
  }

  if (videoFile) {
    const intent = await supabaseApiRequest<{ data: { video_id: string; upload_url: string; headers: Record<string, string> } }>(
      '/api/videos/upload-intent',
      { method: 'POST', body: JSON.stringify({ filename: videoFile.name, mime_type: videoFile.type, size_bytes: videoFile.size }) },
    );
    const put = await fetch(intent.data.upload_url, { method: 'PUT', headers: intent.data.headers, body: videoFile });
    if (!put.ok) throw new Error('Video upload failed');
    const videoId = intent.data.video_id;
    await supabaseApiRequest('/api/videos/' + encodeURIComponent(videoId) + '/complete', { method: 'POST' });

    let ready = false;
    for (let attempt = 0; attempt < 180; attempt++) {
      await new Promise(resolve => window.setTimeout(resolve, 5000));
      const status = await supabaseApiRequest<{ data: { status: string } }>(
        '/api/videos/' + encodeURIComponent(videoId) + '/status',
      );
      if (status.data.status === 'ready') { ready = true; break; }
      if (status.data.status === 'failed') throw new Error('Video processing failed. Your original upload is retained.');
    }
    if (!ready) throw new Error('Video is still processing. Return to Reels later; do not upload it again.');

    await supabaseApiRequest('/api/videos/publish', {
      method: 'POST', body: JSON.stringify({ video_id: videoId, content: content.trim() }),
    });
    return { kind: 'video', videoId };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error('Please sign in again before publishing.');
  if (authData.user.id !== userId) throw new Error('Session mismatch. Please sign in again.');

  const { data: createdPost, error: postError } = await supabase.from('posts').insert({
    author_id: authData.user.id,
    content: content.trim() || null,
    post_type: urls.length > 0 ? 'image' : 'text',
    visibility: 'public',
    status: 'draft',
    comments_enabled: true,
    published_at: null,
    background_id: backgroundId,
    feeling: feeling?.option.label || null,
    feeling_emoji: feeling?.option.emoji || null,
    feeling_kind: feeling?.kind || null,
  }).select('id').single();
  if (postError) throw new Error(postError.message);
  if (!createdPost?.id) throw new Error('The post was created but its ID was not returned.');

  if (imageRows.length) {
    const { error } = await supabase.from('post_media').insert(
      imageRows.map(row => ({ ...row, id: crypto.randomUUID(), post_id: createdPost.id })),
    );
    if (error) throw new Error(error.message);
  }
  if (attachmentRows.length) {
    const { error } = await supabase.from('post_attachments').insert(
      attachmentRows.map(row => ({ ...row, post_id: createdPost.id, owner_id: authData.user.id })),
    );
    if (error) throw new Error(error.message);
  }

  const taggedIds = [...new Set(taggedUserIds.filter(id => typeof id === 'string' && id !== authData.user.id))].slice(0, 20);
  if (taggedIds.length) {
    const { error } = await supabase.from('post_tagged_users').insert(
      taggedIds.map(tagged_user_id => ({
        post_id: createdPost.id,
        tagged_user_id,
        tagged_by_user_id: authData.user.id,
      })),
    );
    if (error) throw new Error(error.message);
  }

  const { error: publishError } = await supabase.from('posts').update({
    status: 'published',
    published_at: new Date().toISOString(),
  }).eq('id', createdPost.id).eq('author_id', authData.user.id);
  if (publishError) throw new Error(publishError.message);

  return { kind: 'post', postId: createdPost.id };
                }
