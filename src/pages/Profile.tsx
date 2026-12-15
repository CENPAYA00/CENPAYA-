import { useEffect, useState, useRef } from 'react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { supabase } from '../lib/supabase';
import { getMyMarketplaceListings } from '../lib/marketplaceDirect';
import { useNavigate } from 'react-router-dom';
import {
  Share2, Camera, Calendar, MapPin, Briefcase,
  Store, ChevronRight, BadgeCheck, ShieldCheck, Star
} from 'lucide-react';
import { getCachedUser, setCached } from '../lib/cache';
import { compressImage } from '../utils/compressImage';
import { useI18n } from '../contexts/i18n';
import FeedPostCard from '../components/FeedPostCard';

export default function Profile() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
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
        setUser({
          ...current,
          country_iso: current.country_code || current.country_iso,
          city: current.location_city || current.city,
          region: current.location_region || current.region,
        });

        const [postsResult, listingsResult, servicesResult, socialResult] = await Promise.all([
          supabaseApiRequest<{ data: any[] }>('/api/posts/mine').catch(() => ({ data: [] as any[] })),
          getMyMarketplaceListings(current.id, 'products').then(data => ({ data })).catch(() => ({ data: [] as any[] })),
          getMyMarketplaceListings(current.id, 'services').then(data => ({ data })).catch(() => ({ data: [] as any[] })),
          supabaseApiRequest<{ data: { followers_count?: number; following_count?: number; liked_post_ids?: string[]; saved_post_ids?: string[] } }>('/api/me/social-summary').catch(() => ({ data: {} as any })),
        ]);
        
        setPosts((postsResult.data || []).map((post: any) => ({ ...post, user_id: post.author_id || post.user_id, username: current.username })));
        setListings(listingsResult.data || []);
        setServices(servicesResult.data || []);
        setFollowerCount(socialResult.data?.followers_count || current.followers_count || 0);
        setFollowingCount(socialResult.data?.following_count || 0);
        setLikedPosts(new Set(socialResult.data?.liked_post_ids || []));
        setSavedPosts(new Set(socialResult.data?.saved_post_ids || []));
      } catch (error: any) {
        console.error('[CenPaya] Profile load failed:', error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const uploadImage = async (file: File, kind: 'avatar' | 'cover') => {
    if (!user) return;
    setUploading(true);
    setUploadError(null);
    try {
      const compressed = await compressImage(file, { maxDimension: kind === 'cover' ? 1400 : 800 });
      if (kind === 'avatar') {
        const path = `${user.id}/avatar-${Date.now()}.jpg`;
        const { error } = await supabase.storage.from('avatars')
          .upload(path, compressed, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(error.message);
        const { data: url, error: e2 } = await supabase.rpc('set_my_avatar', { p_path: path });
        if (e2) throw new Error(e2.message);
        setUser((c: any) => ({ ...c, avatar_url: url }));
      } else {
        const form = new FormData();
        form.append('file', compressed, compressed.name || 'cover.jpg');
        form.append('kind', kind);
        const result = await supabaseApiRequest<{ url: string }>('/api/me/media', { method: 'POST', body: form });
        if (!result.url) throw new Error('Upload failed');
        setUser((c: any) => ({ ...c, cover_url: result.url }));
      }
      setCached('home_posts', null);
    } catch (e: any) {
      const message = e instanceof Error ? e.message : 'Profile image upload failed. Please try again.';
      setUploadError(message);
    } finally { setUploading(false); }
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
    try { await supabaseApiRequest(`/api/posts/${encodeURIComponent(postId)}/like`, { method: currentlyLiked ? 'DELETE' : 'POST' }); }
    catch (error: any) {
      setLikedPosts(prev => { const next = new Set(prev); currentlyLiked ? next.add(postId) : next.delete(postId); return next; });
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes_count: (p.likes_count || 0) + (currentlyLiked ? 1 : -1) } : p));
    }
  };

  const handleSave = async (postId: string) => {
    const isSaved = savedPosts.has(postId);
    setSavedPosts(prev => { const next = new Set(prev); isSaved ? next.delete(postId) : next.add(postId); return next; });
    try { await supabaseApiRequest(`/api/posts/${encodeURIComponent(postId)}/save`, { method: isSaved ? 'DELETE' : 'POST' }); }
    catch (error: any) {
      setSavedPosts(prev => { const next = new Set(prev); isSaved ? next.add(postId) : next.delete(postId); return next; });
    }
  };

  if (loading) return <div className="p-4 text-center text-xs">{t('loading')}</div>;
  if (!user) return <div className="p-4 text-center text-xs">Not logged in.</div>;

  const locationParts = [user.city, user.region, user.country_iso].filter(Boolean);
  const locationLine = locationParts.join(', ');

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
      {uploadError && <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{uploadError}</div>}
      <div className="relative h-40 bg-gradient-to-br from-brand to-brand-dark">
        {user.cover_url && <img src={user.cover_url} alt="" className="w-full h-full object-cover" />}
        <button
          onClick={() => coverRef.current?.click()}
          disabled={uploading}
          className="absolute bottom-3 right-3 w-10 h-10 bg-white/95 dark:bg-darkcard/95 backdrop-blur-sm rounded-full flex items-center justify-center shadow-md cursor-pointer border border-gray-200 dark:border-darkline hover:bg-white transition-colors"
        >
          <Camera size={18} className="text-gray-800 dark:text-gray-200" />
        </button>
        <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.files?.[0] && uploadImage(e.target.files[0], 'cover')} />
      </div>

      <div className="px-4 -mt-12">
        <div className="flex items-end justify-between">
          <div className="relative">
            <div className="w-24 h-24 rounded-full border-4 border-white dark:border-darkcard bg-accent flex items-center justify-center text-white font-black text-3xl overflow-hidden shadow-sm">
              {user.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> : user.username?.[0]?.toUpperCase()}
            </div>
            <button
              onClick={() => avatarRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-0 right-0 w-8 h-8 bg-[#12935a] text-white rounded-full flex items-center justify-center border-2 border-white dark:border-darkcard shadow-md cursor-pointer hover:bg-[#0f7a4a] transition-colors"
            >
              <Camera size={14} />
            </button>
            <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.files?.[0] && uploadImage(e.target.files[0], 'avatar')} />
          </div>

          <div className="flex gap-2 pb-2">
            <button onClick={() => navigate('/settings/personal')} className="bg-[#12935a] text-white text-[11px] font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm">
              Edit profile
            </button>
            <button onClick={handleShare} className="bg-white dark:bg-darkcard text-navy dark:text-white text-[11px] font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm border border-gray-100 dark:border-darkline">
              <Share2 size={12} /> {t('share_profile')}
            </button>
          </div>
        </div>

        <div className="mt-3">
          <h1 className="text-[20px] font-black text-navy dark:text-white">{user.username}</h1>
          <p className="text-[12px] text-gray-500 flex items-center gap-1 mt-1">
            <Calendar size={12} /> {t('member_since')} {new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {user.is_subscribed && <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 text-[9px] font-bold"><BadgeCheck size={11}/> Verified membership</span>}
            {user.is_phone_verified && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 px-2 py-1 text-[9px] font-bold"><ShieldCheck size={11}/> Verified account</span>}
            {Number(user.reviews_count || 0) > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 px-2 py-1 text-[9px] font-bold"><Star size={11} fill="currentColor"/> Trust · {Number(user.average_rating || 0).toFixed(1)} ({user.reviews_count})</span>}
          </div>
          {locationLine && (
            <p className="text-[12px] text-gray-500 mt-1 flex items-center gap-1">
              <MapPin size={12} className="text-accent" /> {locationLine}
            </p>
          )}
          {user.occupation && (
            <p className="text-[12px] text-gray-500 mt-1 flex items-center gap-1">
              <Briefcase size={12} className="text-accent" /> {user.occupation}
            </p>
          )}
          {user.bio && (
            <p className="text-[13px] text-gray-700 dark:text-gray-300 mt-2 leading-relaxed">{user.bio}</p>
          )}
        </div>

        <div className="flex gap-6 mt-4 border-y border-gray-100 dark:border-darkline py-3">
          <div className="text-[13px]">
            <strong className="text-navy dark:text-white text-[15px]">{posts.length}</strong>{' '}
            <span className="text-gray-500">{t('posts')}</span>
          </div>
          {/* Followers/FButtons removed from here and placed in Sidebar */}
        </div>
      </div>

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
              const images: string[] = Array.isArray(l.images) ? l.images : [];
              const cover = images[0];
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

        {tab === 'posts' && posts.length === 0 && (
          <p className="text-center text-[13px] text-gray-400 py-8">{t('no_results')}</p>
        )}
        {tab === 'posts' && renderPosts(posts)}

        {tab === 'market' && listings.length === 0 && (
          <div className="text-center py-8">
            <Store size={32} className="mx-auto text-gray-400 mb-3" />
            <p className="text-[13px] text-gray-400">{t('no_results')}</p>
            <button onClick={() => navigate('/create-listing')} className="mt-4 bg-[#12935a] text-white text-[12px] font-bold px-5 py-2.5 rounded-xl cursor-pointer">
              {t('create_listing')}
            </button>
          </div>
        )}
        {tab === 'market' && listings.map(l => {
          const images: string[] = Array.isArray(l.images) ? l.images : [];
          const cover = images[0];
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
        })}

        {tab === 'services' && services.length === 0 && (
          <div className="text-center py-8">
            <Briefcase size={32} className="mx-auto text-gray-400 mb-3" />
            <p className="text-[13px] text-gray-400">{t('no_services')}</p>
            <button onClick={() => navigate('/create-service')} className="mt-4 bg-[#12935a] text-white text-[12px] font-bold px-5 py-2.5 rounded-xl cursor-pointer">
              {t('create_service')}
            </button>
          </div>
        )}
        {tab === 'services' && services.map(s => (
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
        ))}
      </div>
    </div>
  );
    }
