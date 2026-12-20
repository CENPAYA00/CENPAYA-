import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { setPostLiked, setPostSaved } from '../lib/postInteractions';
import { getCachedUser, getCached, setCached } from '../lib/cache';
import FeedPostCard from '../components/FeedPostCard';
import PullToRefresh from '../components/PullToRefresh';
import CommentsSheet from '../components/CommentsSheet';
import AsyncStatus from '../components/AsyncStatus';

/** Home is for posts only. Videos and followers/following have their own routes. */
export default function Home() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<any[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openPost, setOpenPost] = useState<string | null>(null);
  const [sponsored, setSponsored] = useState<any[]>([]);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await supabaseApiRequest<{ data: any[] }>('/api/feed?limit=40&scope=for_you');
      const feed = (result.data || []).map((post: any) => ({ ...post, user_id: post.author_id || post.user_id, username: post.username || post.display_name || 'User', likes_count: post.likes_count || 0, comments_count: post.comments_count || 0 }));
      setPosts(feed);
      setCached('home_posts_for_you', feed);
      setLiked(new Set(feed.filter((post: any) => post.is_liked).map((post: any) => post.id)));
      setSaved(new Set(feed.filter((post: any) => post.is_saved).map((post: any) => post.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load posts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getCachedUser().then(user => { if (active && user) setUserId(user.id); }).catch(() => undefined);
    const cached = getCached<any[]>('home_posts_for_you');
    if (cached) setPosts(cached);
    void fetchPosts();
    return () => { active = false; };
  }, [fetchPosts]);

  useEffect(() => {
    let active = true;
    void supabaseApiRequest<{ data: any[] }>('/api/feed/sponsored?limit=3')
      .then(result => { if (active) setSponsored(result.data || []); })
      .catch(err => console.warn('Sponsored feed unavailable:', err));
    return () => { active = false; };
  }, []);

  const handleLike = async (id: string) => {
    if (!userId) return;
    const wasLiked = liked.has(id);
    setLiked(prev => { const next = new Set(prev); wasLiked ? next.delete(id) : next.add(id); return next; });
    setPosts(prev => prev.map(p => p.id === id ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) + (wasLiked ? -1 : 1)) } : p));
    try { await setPostLiked(id, userId, !wasLiked); }
    catch (e) {
      setLiked(prev => { const next = new Set(prev); wasLiked ? next.add(id) : next.delete(id); return next; });
      setPosts(prev => prev.map(p => p.id === id ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) + (wasLiked ? 1 : -1)) } : p));
      alert(e instanceof Error ? e.message : 'Could not update like');
    }
  };
  const handleSave = async (id: string) => {
    if (!userId) { alert('Please log in to save posts.'); return; }
    const wasSaved = saved.has(id);
    setSaved(prev => { const next = new Set(prev); wasSaved ? next.delete(id) : next.add(id); return next; });
    try { await setPostSaved(id, userId, !wasSaved); }
    catch (e) {
      setSaved(prev => { const next = new Set(prev); wasSaved ? next.add(id) : next.delete(id); return next; });
      alert(e instanceof Error ? e.message : 'Could not save post');
    }
  };
  const handleShare = async (id: string) => {
    const url = `${window.location.origin}/post/${encodeURIComponent(id)}`;
    try {
      if (navigator.share) await navigator.share({ url, title: 'CenPaya post' });
      else { await navigator.clipboard.writeText(url); alert('Link copied'); }
    } catch { return; }
    void supabaseApiRequest(`/api/posts/${encodeURIComponent(id)}/share`, { method: 'POST', body: JSON.stringify({ channel: 'external' }) }).catch(err => console.warn('Share tracking failed:', err));
  };
  const renderPost = (post: any) => <FeedPostCard key={post.id} post={post} readOnly={false} currentUserId={userId} isLiked={liked.has(post.id)} isSaved={saved.has(post.id)} onLike={() => void handleLike(post.id)} onComment={() => setOpenPost(post.id)} onShare={() => void handleShare(post.id)} onSave={() => void handleSave(post.id)} onSaveToFolder={() => setSaved(prev => new Set(prev).add(post.id))} onFollowToggle={nowFollowing => setPosts(prev => prev.map(p => p.user_id === post.user_id ? { ...p, is_following_author: nowFollowing } : p))} />;

  return <PullToRefresh onRefresh={fetchPosts}>
    <main className="px-2 pb-6">
      <header className="flex items-center justify-between px-2 my-3">
        <h1 className="text-lg font-bold text-navy dark:text-white">Home</h1>
        <button type="button" aria-label="Search CenPaya" onClick={() => navigate('/search?context=home')} className="w-10 h-10 rounded-full bg-white dark:bg-darkcard flex items-center justify-center"><Search size={18}/></button>
      </header>
      <AsyncStatus loading={loading && posts.length === 0} error={error} onRetry={() => void fetchPosts()} empty={!loading && !error && posts.length === 0}>
        {posts.slice(0, 4).map(renderPost)}
        {sponsored.map(item => <button type="button" key={item.campaign_id || item.id} onClick={() => navigate(`/listing/${encodeURIComponent(item.id)}`)} className="w-full text-left rounded-2xl border border-amber-300 bg-white dark:bg-darkcard p-4 mb-3"><span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Sponsored</span><p className="mt-1 font-bold text-navy dark:text-white">{item.title}</p><p className="text-xs text-gray-500 line-clamp-2">{item.description}</p></button>)}
        {posts.slice(4).map(renderPost)}
      </AsyncStatus>
      <CommentsSheet postId={openPost} me={userId} onClose={() => setOpenPost(null)} onCommentAdded={id => setPosts(prev => prev.map(p => p.id === id ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p))}/>
    </main>
  </PullToRefresh>;
}
