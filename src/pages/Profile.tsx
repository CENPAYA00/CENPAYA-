import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Store, ChevronRight } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { setPostLiked, setPostSaved } from '../lib/postInteractions';
import { getCachedUser, setCached } from '../lib/cache';
import { useI18n } from '../contexts/i18n';
import FeedPostCard from '../components/FeedPostCard';
import ProfileHeader from '../components/ProfileHeader';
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
        try {
          const meResult = await supabaseApiRequest<{ user: any }>('/api/me');
          current = meResult.user || current;
        } catch (error) {
          if (!current) throw error;
        }
        if (!current) throw new Error('Your profile could not be loaded. Please sign in again.');

        const normalizedUser = {
          ...current,
          country_iso: current.country_code || current.country_iso,
          city: current.location_city || current.city,
          region: current.location_region || current.region,
        };
        setUser(normalizedUser);

        const data = await loadProfileData(normalizedUser);
        setPosts(data.posts);
        setListings(data.listings);
        setServices(data.services);
        setLikedPosts(new Set(data.likedPostIds));
        setSavedPosts(new Set(data.savedPostIds));
      } catch (error: any) {
        console.error('[CenPaya] Profile load failed:', error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const handleUpload = async (file: File, kind: 'avatar' | 'cover') => {
    if (!user) return;
    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadProfileMedia(user.id, file, kind);
      setUser((c: any) => ({ ...c, [kind === 'avatar' ? 'avatar_url' : 'cover_url']: url }));
      setCached('home_posts', null);
    } catch (e: any) {
      console.error('[Profile] uploadImage failed:', e);
      const message =
        (e && typeof e.message === 'string' && e.message) ||
        (typeof e === 'string' && e) ||
        'Profile image upload failed. Please try again.';
      setUploadError(message);
    } finally {
      setUploading(false);
    }
  };

  const handleShare = async () => {
    if (!user) return;
    const url = `https://cenpaya.pages.dev/seller/${user.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: `@${user.username} on CenPaya`, url }); } catch {}
    } else {
      await navigator.clipboard.writeText(url);
    }
  };

  const handleLike = async (postId: string) => {
    const currentlyLiked = likedPosts.has(postId);
    setLikedPosts(prev => { const next = new Set(prev); currentlyLiked ? next.delete(postId) : next.add(postId); return next; });
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes_count: (p.likes_count || 0) + (currentlyLiked ? -1 : 1) } : p));
    try { await setPostLiked(postId, user.id, !currentlyLiked); }
    catch {
      setLikedPosts(prev => { const next = new Set(prev); currentlyLiked ? next.add(postId) : next.delete(postId); return next; });
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes_count: (p.likes_count || 0) + (currentlyLiked ? 1 : -1) } : p));
    }
  };

  const handleSave = async (postId: string) => {
    const isSaved = savedPosts.has(postId);
    setSavedPosts(prev => { const next = new Set(prev); isSaved ? next.delete(postId) : next.add(postId); return next; });
    try { await setPostSaved(postId, user.id, !isSaved); }
    catch {
      setSavedPosts(prev => { const next = new Set(prev); isSaved ? next.add(postId) : next.delete(postId); return next; });
    }
  };

  if (loading) return <div className="p-4 text-center text-xs">{t('loading')}</div>;
  if (!user) return <div className="p-4 text-center text-xs">Not logged in.</div>;

  const renderPosts = (postsList: any[]) => postsList.map(post => (
    <FeedPostCard
      key={`p-${post.id}`}
      post={post}
      currentUserId={user.id}
      isLiked={likedPosts.has(post.id)}
      isSaved={savedPosts.has(post.id)}
      onLike={() => handleLike(post.id)}
      onComment={() => navigate(`/post/${post.id}`)}
      onShare={() => {}}
      onSave={() => handleSave(post.id)}
    />
  ));

  return (
    <div className="pb-24">
      {uploadError && (
        <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
          {uploadError}
        </div>
      )}

      <ProfileHeader
        user={user}
        uploading={uploading}
        postsCount={posts.length}
        onUpload={handleUpload}
        onEdit={() => navigate('/settings/personal')}
        onShare={handleShare}
      />

      <div className="flex border-b border-gray-200 dark:border-darkline mt-2 px-2">
        {(['all', 'posts', 'market', 'services'] as const).map(k => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`flex-1 py-3 text-[13px] font-bold cursor-pointer transition-colors ${
              tab === k ? 'text-[#12935a] border-b-2 border-[#12935a]' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {k === 'all' ? t('all') : k === 'posts' ? t('posts') : k === 'market' ? 'Market' : t('services')}
          </button>
        ))}
      </div>

      <div className="px-3 py-3">
        {tab === 'all' && (
          <>
            {posts.length === 0 && listings.length === 0 && services.length === 0 && (
              <p className="text-center text-[13px] text-gray-400 py-8">{t('no_results')}</p>
            )}
            {renderPosts(posts)}

            {listings.map(l => {
              const cover = Array.isArray(l.images) ? l.images[0] : null;
              const priceLabel = l.price_is_range
                ? `${Number(l.price_min || 0).toLocaleString()} – ${Number(l.price_max || l.price_min || 0).toLocaleString()}`
                : `${Number(l.price || 0).toLocaleString()}`;
              return (
                <button
                  key={`l-${l.id}`}
                  onClick={() => navigate(`/listing/${l.id}`)}
                  className="w-full bg-white dark:bg-darkcard rounded-[20px] shadow-sm mb-3 overflow-hidden text-left flex cursor-pointer border border-gray-100 dark:border-darkline"
                >
                  <div className="w-24 h-24 bg-gray-100 dark:bg-darkline shrink-0">
                    {cover ? <img src={cover} alt="" className="w-full h-full object-cover" /> :
                      <div className="w-full h-full flex items-center justify-center"><Store size={20} className="text-gray-400" /></div>}
                  </div>
                  <div className="flex-1 p-3 min-w-0">
                    <p className="text-[14px] font-bold text-navy dark:text-white truncate">{l.title}</p>
                    <p className="text-[14px] font-black text-[#12935a] mt-1">{priceLabel} <span className="text-[10px]">XAF</span></p>
                  </div>
                  <ChevronRight size={18} className="text-gray-400 self-center mr-3" />
                </button>
              );
            })}

            {services.map(s => (
              <button
                key={`s-${s.id}`}
                onClick={() => navigate(`/service/${s.id}`)}
                className="w-full bg-white dark:bg-darkcard rounded-[20px] shadow-sm mb-3 p-3 text-left flex items-center gap-3 cursor-pointer border border-gray-100 dark:border-darkline"
              >
                <div className="w-10 h-10 bg-[#eaf6ef] rounded-xl flex items-center justify-center shrink-0">
                  <Briefcase size={18} className="text-[#12935a]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-bold text-navy dark:text-white truncate">{s.title}</p>
                  <p className="text-[12px] text-[#12935a] font-bold mt-0.5">{Number(s.starting_price || 0).toLocaleString()} XAF</p>
                </div>
                <ChevronRight size={18} className="text-gray-400" />
              </button>
            ))}
          </>
        )}

        {tab === 'posts' && (posts.length === 0 ? (
          <p className="text-center text-[13px] text-gray-400 py-8">{t('no_results')}</p>
        ) : renderPosts(posts))}

        {tab === 'market' && (listings.length === 0 ? (
          <div className="text-center py-8">
            <Store size={32} className="mx-auto text-gray-400 mb-3" />
            <p className="text-[13px] text-gray-400">{t('no_results')}</p>
            <button onClick={() => navigate('/create-listing')} className="mt-4 bg-[#12935a] text-white text-[12px] font-bold px-5 py-2.5 rounded-xl cursor-pointer">
              {t('create_listing')}
            </button>
          </div>
        ) : listings.map(l => {
          const cover = Array.isArray(l.images) ? l.images[0] : null;
          const priceLabel = l.price_is_range
            ? `${Number(l.price_min || 0).toLocaleString()} – ${Number(l.price_max || l.price_min || 0).toLocaleString()}`
            : `${Number(l.price || 0).toLocaleString()}`;
          return (
            <button
              key={l.id}
              onClick={() => navigate(`/listing/${l.id}`)}
              className="w-full bg-white dark:bg-darkcard rounded-[20px] shadow-sm mb-3 overflow-hidden text-left flex cursor-pointer border border-gray-100 dark:border-darkline"
            >
              <div className="w-24 h-24 bg-gray-100 dark:bg-darkline shrink-0">
                {cover ? <img src={cover} alt="" className="w-full h-full object-cover" /> :
                  <div className="w-full h-full flex items-center justify-center"><Store size={20} className="text-gray-400" /></div>}
              </div>
              <div className="flex-1 p-3 min-w-0">
                <p className="text-[14px] font-bold text-navy dark:text-white truncate">{l.title}</p>
                <p className="text-[14px] font-black text-[#12935a] mt-1">{priceLabel} <span className="text-[10px]">XAF</span></p>
                {l.location_city && <p className="text-[12px] text-gray-500 mt-0.5">{l.location_city}</p>}
              </div>
              <ChevronRight size={18} className="text-gray-400 self-center mr-3" />
            </button>
          );
        }))}

        {tab === 'services' && (services.length === 0 ? (
          <div className="text-center py-8">
            <Briefcase size={32} className="mx-auto text-gray-400 mb-3" />
            <p className="text-[13px] text-gray-400">{t('no_services')}</p>
            <button onClick={() => navigate('/create-service')} className="mt-4 bg-[#12935a] text-white text-[12px] font-bold px-5 py-2.5 rounded-xl cursor-pointer">
              {t('create_service')}
            </button>
          </div>
        ) : services.map(s => (
          <button
            key={s.id}
            onClick={() => navigate(`/service/${s.id}`)}
            className="w-full bg-white dark:bg-darkcard rounded-[20px] shadow-sm mb-3 p-3 text-left flex items-center gap-3 cursor-pointer border border-gray-100 dark:border-darkline"
          >
            <div className="w-10 h-10 bg-[#eaf6ef] rounded-xl flex items-center justify-center shrink-0">
              <Briefcase size={18} className="text-[#12935a]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-bold text-navy dark:text-white truncate">{s.title}</p>
              <p className="text-[12px] text-[#12935a] font-bold mt-0.5">{Number(s.starting_price || 0).toLocaleString()} XAF</p>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
        )))}
      </div>
    </div>
  );
    }
