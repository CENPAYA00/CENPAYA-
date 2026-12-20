import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Store, ChevronRight } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { setPostLiked, setPostSaved } from '../lib/postInteractions';
import { getCachedUser, setCached } from '../lib/cache';
import { useI18n } from '../contexts/i18n';
import FeedPostCard from '../components/FeedPostCard';
import ProfileHeader from '../components/ProfileHeader';
import CreatorActions from '../components/CreatorActions';
import { loadProfileData, uploadProfileMedia } from '../lib/profileApi';

export default function Profile() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);
  const [tab, setTab] = useState<'all' | 'posts' | 'market' | 'services'>('all');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  const [savedPosts, setSavedPosts] = useState<Set<string>>(new Set());

  useEffect(() => {
    const load = async () => {
      try {
        const cached = await getCachedUser();
        let current = cached;
        try { const result = await supabaseApiRequest<{ user: any }>('/api/me'); current = result.user || current; }
        catch (error) { if (!current) throw error; }
        if (!current) throw new Error('Your profile could not be loaded. Please sign in again.');
        const normalized = { ...current, country_iso: current.country_code || current.country_iso, city: current.location_city || current.city, region: current.location_region || current.region };
        setUser(normalized);
        const data = await loadProfileData(normalized);
        setPosts(data.posts); setListings(data.listings); setServices(data.services);
        setLikedPosts(new Set(data.likedPostIds)); setSavedPosts(new Set(data.savedPostIds));
      } catch (error) { console.error('[CenPaya] Profile load failed:', error); }
      finally { setLoading(false); }
    };
    void load();
  }, []);

  const handleUpload = async (file: File, kind: 'avatar' | 'cover') => {
    if (!user) return;
    setUploading(true); setUploadError(null);
    try {
      const url = await uploadProfileMedia(user.id, file, kind);
      setUser((current: any) => ({ ...current, [kind === 'avatar' ? 'avatar_url' : 'cover_url']: url }));
      setCached('home_posts', null);
    } catch (error) {
      console.error('[Profile] upload failed:', error);
      setUploadError(error instanceof Error ? error.message : 'Profile image upload failed. Please try again.');
    } finally { setUploading(false); }
  };
  const handleShare = async () => {
    if (!user) return;
    const url = `${window.location.origin}/seller/${user.id}`;
    if (navigator.share) { try { await navigator.share({ title: `@${user.username} on CenPaya`, url }); } catch { /* cancelled */ } }
    else await navigator.clipboard.writeText(url);
  };
  const handleLike = async (id: string) => {
    const wasLiked = likedPosts.has(id);
    setLikedPosts(prev => { const next = new Set(prev); wasLiked ? next.delete(id) : next.add(id); return next; });
    setPosts(prev => prev.map(p => p.id === id ? { ...p, likes_count: (p.likes_count || 0) + (wasLiked ? -1 : 1) } : p));
    try { await setPostLiked(id, user.id, !wasLiked); }
    catch {
      setLikedPosts(prev => { const next = new Set(prev); wasLiked ? next.add(id) : next.delete(id); return next; });
      setPosts(prev => prev.map(p => p.id === id ? { ...p, likes_count: (p.likes_count || 0) + (wasLiked ? 1 : -1) } : p));
    }
  };
  const handleSave = async (id: string) => {
    const wasSaved = savedPosts.has(id);
    setSavedPosts(prev => { const next = new Set(prev); wasSaved ? next.delete(id) : next.add(id); return next; });
    try { await setPostSaved(id, user.id, !wasSaved); }
    catch { setSavedPosts(prev => { const next = new Set(prev); wasSaved ? next.add(id) : next.delete(id); return next; }); }
  };

  if (loading) return <div className="p-4 text-center text-xs">{t('loading')}</div>;
  if (!user) return <div className="p-4 text-center text-xs">Not logged in.</div>;
  const renderPosts = (items: any[]) => items.map(post => <FeedPostCard key={`p-${post.id}`} post={post} currentUserId={user.id} isLiked={likedPosts.has(post.id)} isSaved={savedPosts.has(post.id)} onLike={() => void handleLike(post.id)} onComment={() => navigate(`/post/${post.id}`)} onShare={() => {}} onSave={() => void handleSave(post.id)} />);
  const renderListings = (items: any[]) => items.map(l => {
    const cover = Array.isArray(l.images) ? l.images[0] : null;
    const price = l.price_is_range ? `${Number(l.price_min || 0).toLocaleString()} – ${Number(l.price_max || l.price_min || 0).toLocaleString()}` : Number(l.price || 0).toLocaleString();
    return <button key={l.id} type="button" onClick={() => navigate(`/listing/${l.id}`)} className="w-full bg-white dark:bg-darkcard rounded-2xl shadow-sm mb-3 overflow-hidden text-left flex border border-gray-100 dark:border-darkline"><div className="w-24 h-24 bg-gray-100 dark:bg-darkline shrink-0">{cover ? <img src={cover} alt="" className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center"><Store size={20}/></div>}</div><div className="flex-1 p-3 min-w-0"><p className="text-sm font-bold text-navy dark:text-white truncate">{l.title}</p><p className="text-sm font-bold text-[#12935a] mt-1">{price} XAF</p>{l.location_city && <p className="text-xs text-gray-500">{l.location_city}</p>}</div><ChevronRight size={18} className="text-gray-400 self-center mr-3"/></button>;
  });
  const renderServices = (items: any[]) => items.map(s => <button key={s.id} type="button" onClick={() => navigate(`/service/${s.id}`)} className="w-full bg-white dark:bg-darkcard rounded-2xl shadow-sm mb-3 p-3 text-left flex items-center gap-3 border border-gray-100 dark:border-darkline"><Briefcase size={20} className="text-[#12935a]"/><div className="flex-1 min-w-0"><p className="text-sm font-bold text-navy dark:text-white truncate">{s.title}</p><p className="text-xs font-bold text-[#12935a]">{Number(s.starting_price || 0).toLocaleString()} XAF</p></div><ChevronRight size={18}/></button>);

  return <div className="pb-24">
    {uploadError && <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{uploadError}</div>}
    <ProfileHeader user={user} uploading={uploading} postsCount={posts.length} onUpload={handleUpload} onEdit={() => navigate('/settings/personal')} onShare={handleShare}/>
    <div className="px-3 pt-3"><CreatorActions /></div>
    <div className="flex border-b border-gray-200 dark:border-darkline mt-2 px-2">{(['all', 'posts', 'market', 'services'] as const).map(k => <button key={k} type="button" onClick={() => setTab(k)} className={`flex-1 py-3 text-xs font-bold ${tab === k ? 'text-[#12935a] border-b-2 border-[#12935a]' : 'text-gray-500 dark:text-gray-400'}`}>{k === 'all' ? t('all') : k === 'posts' ? t('posts') : k === 'market' ? 'Market' : t('services')}</button>)}</div>
    <div className="px-3 py-3">
      {tab === 'all' && <>{posts.length + listings.length + services.length === 0 && <p className="text-center text-sm text-gray-400 py-8">{t('no_results')}</p>}{renderPosts(posts)}{renderListings(listings)}{renderServices(services)}</>}
      {tab === 'posts' && (posts.length ? renderPosts(posts) : <p className="text-center text-sm text-gray-400 py-8">{t('no_results')}</p>)}
      {tab === 'market' && (listings.length ? renderListings(listings) : <div className="text-center py-8"><Store size={32} className="mx-auto text-gray-400 mb-3"/><p className="text-sm text-gray-400">{t('no_results')}</p><button type="button" onClick={() => navigate('/create-listing')} className="mt-4 bg-[#12935a] text-white text-xs font-bold px-5 py-2.5 rounded-xl">{t('create_listing')}</button></div>)}
      {tab === 'services' && (services.length ? renderServices(services) : <div className="text-center py-8"><Briefcase size={32} className="mx-auto text-gray-400 mb-3"/><p className="text-sm text-gray-400">{t('no_services')}</p><button type="button" onClick={() => navigate('/create-service')} className="mt-4 bg-[#12935a] text-white text-xs font-bold px-5 py-2.5 rounded-xl">{t('create_service')}</button></div>)}
    </div>
  </div>;
}
