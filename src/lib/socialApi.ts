import { supabaseApiRequest } from './supabaseApi';
import { togglePostSaved } from './postInteractions';

export const api = {
  getFeed: async (limit = 20, offset = 0) => {
    const result = await supabaseApiRequest<{ data: any[] }>(`/api/feed?limit=${limit}&offset=${offset}`);
    return result.data ?? [];
  },
  toggleSave: async (postId: string) => {
    const saved = await togglePostSaved(postId);
    return { success: true, saved };
  },
  trackShare: async (postId: string, channel = 'external') => {
    try { await supabaseApiRequest(`/api/posts/${encodeURIComponent(postId)}/share`, { method: 'POST', body: JSON.stringify({ channel }) }); }
    catch (error) { console.warn('share tracking failed', error); }
  },
};
