import { supabaseApiRequest } from './supabaseApi';

export const api = {
  getFeed: async (limit = 20, offset = 0) => {
    const result = await supabaseApiRequest<{ data: any[] }>(`/api/feed?limit=${limit}&offset=${offset}`);
    return result.data ?? [];
  },
  toggleSave: async (postId: string) => {
    const state = await supabaseApiRequest<{ saved: boolean }>(`/api/posts/${encodeURIComponent(postId)}/my-state`);
    return supabaseApiRequest(`/api/posts/${encodeURIComponent(postId)}/save`, { method: state.saved ? 'DELETE' : 'POST' });
  },
  trackShare: async (postId: string, channel = 'external') => {
    try { await supabaseApiRequest(`/api/posts/${encodeURIComponent(postId)}/share`, { method: 'POST', body: JSON.stringify({ channel }) }); }
    catch (error) { console.warn('share tracking failed', error); }
  },
};
