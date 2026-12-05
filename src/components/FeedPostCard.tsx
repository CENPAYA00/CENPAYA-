import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Heart, MessageCircle, Share2, X, MoreHorizontal,
  Bookmark, EyeOff, Flag, Download, Link as LinkIcon, Crown, AtSign, Globe, Folder, FolderPlus
} from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import ImageGrid from './ImageGrid';
import DocumentCard from './DocumentCard';
import ReportSheet from './ReportSheet';
import FollowButton from './FollowButton';
import ShareSheet from './ShareSheet';
import DemoBadge from './DemoBadge';
import { useSound } from '../contexts/sound';

type Props = {
  post: any;
  currentUserId?: string | null;
  isLiked?: boolean;
  isSaved?: boolean;
  onLike?: (postId: string) => void;
  onComment?: (postId: string) => void;
  onShare?: (postId: string) => void;
  onSave?: (postId: string) => void;
  onSaveToFolder?: (postId: string, folderId: string) => void;
  onHide?: (postId: string) => void;
  onFollowToggle?: (isNowFollowing: boolean) => void;
  readOnly?: boolean;
};

function colorToVar(id: string): { bg: string; isGradient: boolean } {
  switch (id) {
    case 'pink':           return { bg: '#E40046', isGradient: false };
    case 'charcoal':       return { bg: '#1C1E21', isGradient: false };
    case 'blue':           return { bg: '#1877F2', isGradient: false };
    case 'maroon':         return { bg: '#6B1426', isGradient: false };
    case 'purple-magenta': return { bg: 'linear-gradient(135deg, #7F00FF, #E100FF)', isGradient: true };
    case 'sunset':         return { bg: 'linear-gradient(45deg, #FF416C, #FF4B2B)', isGradient: true };
    case 'cyan-blue':      return { bg: 'linear-gradient(180deg, #00B4DB, #0083B0)', isGradient: true };
    default:               return { bg: '#1877F2', isGradient: false };
  }
}

export default function FeedPostCard({
  post, currentUserId, isLiked = false, isSaved = false, onLike, onComment, onShare, onSave, onSaveToFolder, onHide, onFollowToggle, readOnly = false,
}: Props) {
  const navigate = useNavigate();
  const { play } = useSound();
  
  const [hidden, setHidden] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [showSaveFolders, setShowSaveFolders] = useState(false);
  const [saveFolders, setSaveFolders] = useState<Array<{id:string;name:string}>>([]);
  const [saveFoldersLoading, setSaveFoldersLoading] = useState(false);
  const [showPostMenu, setShowPostMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [isInterested, setIsInterested] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const postElementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = postElementRef.current;
    if (!element || !currentUserId || !post?.id || typeof IntersectionObserver === 'undefined') return;
    let impressionSent = false, visibleSince = 0, lastReportedAt = 0;
    let dwellTimer: number | undefined;
    const send = (event_type: string, dwell_ms = 0) => supabaseApiRequest('/api/feed/events', { method: 'POST', body: JSON.stringify({ post_id: post.id, event_type, dwell_ms, source: 'feed' }) }).catch(() => undefined);
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          if (!impressionSent) { impressionSent = true; void send('impression'); }
          if (!visibleSince) {
            visibleSince = Date.now(); lastReportedAt = visibleSince;
            dwellTimer = window.setInterval(() => { const now = Date.now(), elapsed = now - lastReportedAt; if (elapsed >= 2500) { void send('dwell', Math.min(300000, elapsed)); lastReportedAt = now; } }, 3000);
          }
        } else if (visibleSince) {
          window.clearInterval(dwellTimer);
          const now = Date.now(), elapsed = now - lastReportedAt;
          if (now - visibleSince < 1500) void send('skip'); else if (elapsed >= 1000) void send('dwell', Math.min(300000, elapsed));
          visibleSince = 0; lastReportedAt = 0;
        }
      }
    }, { threshold: [0, 0.6, 1] });
    observer.observe(element);
    return () => { observer.disconnect(); window.clearInterval(dwellTimer); };
  }, [post?.id, currentUserId]);

  if (hidden) return null;

  const images: string[] = Array.isArray(post.image_url)
    ? post.image_url
    : post.image_url
      ? post.image_url.split(',').map((s: string) => s.trim()).filter(Boolean)
      : [];

  const docs: any[] = Array.isArray(post.documents) ? post.documents : [];
  const tags: any[] = Array.isArray(post.tags) ? post.tags : [];
  const authorIsPremium = !!post.author_is_premium;
  const isFollowingAuthor = !!post.is_following_author;

  const text = post.content || '';
  const isLong = text.length > 180;
  const displayText = isLong && !expanded ? text.slice(0, 180) + '…' : text;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const markInterested = async () => {
    setShowPostMenu(false);
    setIsInterested(true);
    showToast('Marked as interested');
    try {
      await supabaseApiRequest(`/api/posts/${encodeURIComponent(post.id)}/not-interested`, { method: 'POST', body: JSON.stringify({ preference: 'interested' }) });
    } catch {}
  };

  const notInterested = async () => {
    setShowPostMenu(false);
    setHidden(true);
    showToast("You won't see this again");
    onHide?.(post.id);
    try {
      await supabaseApiRequest(`/api/posts/${encodeURIComponent(post.id)}/not-interested`, { method: 'POST', body: JSON.stringify({ preference: 'not_interested' }) });
    } catch {}
  };

  const hideSingle = async () => {
    setShowPostMenu(false);
    setHidden(true);
    showToast('Post hidden');
    onHide?.(post.id);
  };

  const saveToGallery = async () => {
    setShowPostMenu(false);
    if (images.length === 0) { showToast('No image to save.'); return; }
    try {
      const res = await fetch(images[0]);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `cenpaya-${post.id.slice(0, 8)}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      showToast('Saved to your device');
    } catch { showToast('Could not save image.'); }
  };

  const copyLink = async () => {
    setShowPostMenu(false);
    const url = `https://cenpaya.pages.dev/post/${post.id}`;
    try { await navigator.clipboard.writeText(url); showToast('Link copied'); }
    catch { prompt('Copy this link:', url); }
  };

  const openSaveFolders = async () => {
    if (isSaved) { onSave?.(post.id); return; }
    setShowSaveFolders(true); setSaveFoldersLoading(true);
    try { const result=await supabaseApiRequest<{data:Array<{id:string;name:string}>}>('/api/saved/folders'); setSaveFolders(result.data||[]); }
    catch (error:any) { showToast(error.message||'Could not load folders'); }
    finally { setSaveFoldersLoading(false); }
  };
  const saveIntoFolder = async (folderId:string) => {
    try { await supabaseApiRequest('/api/posts/'+encodeURIComponent(post.id)+'/save',{method:'POST',body:JSON.stringify({folder_id:folderId})}); onSaveToFolder?.(post.id,folderId); setShowSaveFolders(false); showToast('Saved to folder'); }
    catch (error:any) { showToast(error.message||'Could not save to folder'); }
  };

  const openShareSheet = () => {
    play('tap');
    setShowShareSheet(true);
  };

  const handleShareComplete = () => {
    play('success');
    onShare?.(post.id);
    showToast('Sent');
  };

  const Toast = toast ? (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-black/85 text-white text-[11px] font-bold px-4 py-2 rounded-full z-[250]">
      {toast}
    </div>
  ) : null;

  const AuthorRow = (
    <div className="flex items-center gap-2.5 p-3.5 pb-2">
      <button onClick={() => navigate(`/seller/${post.user_id}`)} className="cursor-pointer shrink-0">
        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#14a465] to-[#0a3d2b] flex items-center justify-center text-base font-bold text-white overflow-hidden">
          {post.avatar_url ? (
            <img src={post.avatar_url} alt="" className="w-11 h-11 rounded-full object-cover" />
          ) : (
            post.username?.[0]?.toUpperCase() || 'U'
          )}
        </div>
      </button>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <button onClick={() => navigate(`/seller/${post.user_id}`)} className="cursor-pointer min-w-0">
            <p data-no-translate className="text-[15px] font-bold text-navy dark:text-white truncate">
              {post.username}
            </p>
          </button>
          {authorIsPremium && (
            <span className="bg-gold/15 text-gold text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 shrink-0">
              <Crown size={10} /> PRO
            </span>
          )}
          {post.is_demo && <DemoBadge />}
        </div>
        <div className="flex items-center gap-1 text-[12px] text-mute flex-wrap">
          <span>{new Date(post.created_at).toLocaleDateString()}</span>
          <span>·</span>
          <Globe size={11} />
        </div>
      </div>

      {/* EXACTLY AS CLAUDE SPECIFIED */}
      {!readOnly && currentUserId !== post.user_id && (
        <>
          <button
            onClick={() => navigate(`/chat?user=${post.user_id}`)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#12935a] bg-[#eaf6ef] dark:bg-[#12935a]/10 shrink-0 cursor-pointer"
            title="Message author"
          >
            <MessageCircle size={15} />
          </button>
          <FollowButton
            targetId={post.user_id}
            initialFollowing={isFollowingAuthor}
            onFollowToggle={onFollowToggle}
            variant="post"
          />
        </>
      )}

      {/* EXACTLY AS CLAUDE SPECIFIED */}
      {!readOnly && (
        <div className="flex items-center gap-1">
          <button onClick={() => setShowPostMenu(true)} aria-label="More options" className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 shrink-0 cursor-pointer">
            <MoreHorizontal size={16} />
          </button>
          <button onClick={hideSingle} aria-label="Hide this post" className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 shrink-0 cursor-pointer">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );

  const TagsRow = tags.length > 0 ? (
    <div className="px-3.5 pb-2 flex items-center gap-1 flex-wrap">
      <AtSign size={12} className="text-brand" />
      {tags.map((t: any) => (
        <button key={t.user_id} onClick={() => navigate(`/seller/${t.user_id}`)} className="text-[12px] font-bold text-brand cursor-pointer">
          {t.username}
        </button>
      ))}
    </div>
  ) : null;

  const menus = (
    <>
      {showShareSheet && !readOnly && (
        <ShareSheet postId={post.id} onClose={() => setShowShareSheet(false)} onShared={() => handleShareComplete()} />
      )}
      {showSaveFolders && !readOnly && (
        <div className="fixed inset-0 z-[210] bg-black/60 flex items-end" onClick={()=>setShowSaveFolders(false)}>
          <div onClick={e=>e.stopPropagation()} className="w-full rounded-t-3xl bg-white dark:bg-darkcard p-4 pb-8 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3"><p className="text-sm font-bold text-navy dark:text-white">Save to…</p><button onClick={()=>setShowSaveFolders(false)} className="text-xs text-gray-500">Close</button></div>
            <button onClick={()=>{onSave?.(post.id);setShowSaveFolders(false);}} className="w-full flex items-center gap-3 rounded-xl bg-offwhite dark:bg-darkbg p-3 mb-2 text-left"><Bookmark size={17}/><span className="text-sm font-bold text-navy dark:text-white">All saved</span></button>
            {saveFoldersLoading?<p className="p-4 text-center text-xs text-gray-500">Loading folders…</p>:saveFolders.map(folder=><button key={folder.id} onClick={()=>void saveIntoFolder(folder.id)} className="w-full flex items-center gap-3 rounded-xl p-3 mb-1 hover:bg-offwhite dark:hover:bg-darkbg text-left"><Folder size={17} className="text-brand"/><span className="text-sm font-bold text-navy dark:text-white">{folder.name}</span></button>)}
            <button onClick={()=>navigate('/saved')} className="w-full flex items-center gap-2 rounded-xl border border-dashed border-gray-300 dark:border-darkline p-3 mt-2 text-brand text-sm font-bold"><FolderPlus size={16}/> Manage saved folders</button>
          </div>
        </div>
      )}
      {showPostMenu && !readOnly && (
        <PostMenu hasImage={images.length > 0} isInterested={isInterested} onClose={() => setShowPostMenu(false)} onInterested={markInterested} onNotInterested={notInterested} onReport={() => { setShowPostMenu(false); setShowReport(true); }} onSaveToGallery={saveToGallery} onCopyLink={copyLink} />
      )}
      {showReport && <ReportSheet targetType="post" targetId={post.id} onClose={() => setShowReport(false)} />}
      {Toast}
    </>
  );

  if (post.post_type === 'colored' && post.bg_color && images.length === 0) {
    const { bg, isGradient } = colorToVar(post.bg_color);
    const inlineStyle: React.CSSProperties = isGradient ? { backgroundImage: bg, color: '#ffffff' } : { backgroundColor: bg, color: '#ffffff' };

    return (
      <>
        <article ref={postElementRef} className="bg-white dark:bg-darkcard rounded-[20px] shadow-soft mb-4 overflow-hidden border border-gray-100 dark:border-darkline" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 400px' }}>
          {AuthorRow}
          <div onClick={() => navigate(`/post/${post.id}`)} style={inlineStyle} className="cursor-pointer py-16 px-6 flex items-center justify-center min-h-[220px]">
            <p data-no-translate className="text-xl font-bold text-center !text-white whitespace-pre-wrap leading-relaxed max-w-md">
              {post.content}
            </p>
          </div>
          {TagsRow}
          <MetricsRow likes={post.likes_count} comments={post.comments_count} shares={post.shares_count} onComment={() => onComment?.(post.id)} />
          
          {/* EXACTLY AS CLAUDE SPECIFIED */}
          {!readOnly && <ActionBar post={post} isLiked={isLiked} isSaved={isSaved} onLike={() => onLike?.(post.id)} onComment={() => onComment?.(post.id)} onShare={openShareSheet} onSave={openSaveFolders} />}
        </article>
        {menus}
      </>
    );
  }

  return (
    <>
      <article ref={postElementRef} className="bg-white dark:bg-darkcard rounded-[20px] shadow-soft mb-4 overflow-hidden border border-gray-100 dark:border-darkline" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 520px' }}>
        {AuthorRow}
        {text && (
          <div data-no-translate className="px-3.5 pb-2.5 text-[15px] text-gray-900 dark:text-gray-100 whitespace-pre-wrap break-words leading-relaxed">
            {displayText}
            {isLong && !expanded && (
              <>
                {' '}
                <button onClick={() => setExpanded(true)} className="text-mute font-semibold hover:underline">See more</button>
              </>
            )}
          </div>
        )}
        {images.length > 0 && <ImageGrid images={images} onOpenImage={() => navigate(`/post/${post.id}`)} />}
        {docs.length > 0 && (
          <div className="px-3.5 pb-2">
            {docs.map((file, i) => <DocumentCard key={file.id||i} url={typeof file==="string"?file:file.url} name={file.name} size={file.size} mime_type={file.mime_type} />)}
          </div>
        )}
        {TagsRow}
        <MetricsRow likes={post.likes_count} comments={post.comments_count} shares={post.shares_count} onComment={() => onComment?.(post.id)} />
        
        {/* EXACTLY AS CLAUDE SPECIFIED */}
        {!readOnly && <ActionBar post={post} isLiked={isLiked} isSaved={isSaved} onLike={() => onLike?.(post.id)} onComment={() => onComment?.(post.id)} onShare={openShareSheet} onSave={openSaveFolders} />}
      </article>
      {menus}
    </>
  );
}

function PostMenu({ hasImage, isInterested, onClose, onInterested, onNotInterested, onReport, onSaveToGallery, onCopyLink }: any) {
  return (
    <div className="fixed inset-0 z-[200] bg-black/50 flex items-end" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full bg-white dark:bg-darkcard rounded-t-3xl animate-slide-up pb-safe">
        <div className="p-4 border-b border-gray-100 dark:border-darkline flex items-center justify-between">
          <p className="text-[15px] font-bold text-navy dark:text-white">Post options</p>
          <button onClick={onClose} className="cursor-pointer bg-gray-100 dark:bg-white/10 p-1.5 rounded-full"><X size={18} /></button>
        </div>
        <div className="p-3 space-y-2">
          {!isInterested && (
            <button onClick={onInterested} className="w-full text-left p-3.5 rounded-2xl bg-brand/10 text-brand font-bold text-[14px] flex items-center gap-2 cursor-pointer">
              <Heart size={16} /> Interested
            </button>
          )}
          <button onClick={onNotInterested} className="w-full text-left p-3.5 rounded-2xl bg-offwhite dark:bg-darkbg text-navy dark:text-white font-bold text-[14px] flex items-center gap-2 cursor-pointer">
            <EyeOff size={16} /> Not interested
          </button>
          <button onClick={onNotInterested} className="w-full text-left p-3.5 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 font-bold text-[14px] flex items-center gap-2 cursor-pointer">
            <X size={16} /> I don't want to see it
          </button>
          {hasImage && (
            <button onClick={onSaveToGallery} className="w-full text-left p-3.5 rounded-2xl bg-offwhite dark:bg-darkbg text-navy dark:text-white font-bold text-[14px] flex items-center gap-2 cursor-pointer">
              <Download size={16} /> Save image to device
            </button>
          )}
          <button onClick={onCopyLink} className="w-full text-left p-3.5 rounded-2xl bg-offwhite dark:bg-darkbg text-navy dark:text-white font-bold text-[14px] flex items-center gap-2 cursor-pointer">
            <LinkIcon size={16} /> Copy post link
          </button>
          <button onClick={onReport} className="w-full text-left p-3.5 rounded-2xl bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 font-bold text-[14px] flex items-center gap-2 cursor-pointer">
            <Flag size={16} /> Report post
          </button>
        </div>
      </div>
    </div>
  );
}

function MetricsRow({ likes, comments, shares, onComment }: { likes: number; comments: number; shares: number; onComment: () => void }) {
  const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n || 0);
  const l = fmt(likes || 0);
  const c = fmt(comments || 0);
  const s = fmt(shares || 0);

  if (!likes && !comments && !shares) return null;

  return (
    <div className="flex items-center justify-between px-3.5 py-2.5 text-[13px] text-mute">
      <div className="flex items-center gap-2">
        {likes > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center text-[11px]">♥</span>
            {l}
          </span>
        )}
      </div>
      <span className="flex items-center gap-1">
        <button onClick={onComment} className="hover:underline cursor-pointer">{c} comments</button>
        {shares > 0 && <span>· {s} shares</span>}
      </span>
    </div>
  );
}

function ActionBar({ isLiked, isSaved, onLike, onComment, onShare, onSave }: any) {
  const { play } = useSound();
  return (
    <div className="grid grid-cols-4 gap-0 px-1 py-1 border-t border-gray-100 dark:border-darkline">
      <button data-silent onClick={() => { play('like'); onLike(); }} className={`flex items-center justify-center gap-2 py-2.5 rounded-xl transition-colors active:bg-gray-50 dark:active:bg-white/5 cursor-pointer ${isLiked ? 'text-red-500' : 'text-gray-600 dark:text-gray-300'}`}>
        <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} /> Like
      </button>
      <button data-silent onClick={() => { play('comment'); onComment(); }} className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-gray-600 dark:text-gray-300 active:bg-gray-50 dark:active:bg-white/5 cursor-pointer">
        <MessageCircle size={18} /> Comment
      </button>
      <button data-silent onClick={() => { play('share'); onShare(); }} className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-gray-600 dark:text-gray-300 active:bg-gray-50 dark:active:bg-white/5 cursor-pointer">
        <Share2 size={18} /> Share
      </button>
      <button data-silent onClick={() => { play('tap'); onSave(); }} className={`flex items-center justify-center gap-2 py-2.5 rounded-xl active:bg-gray-50 dark:active:bg-white/5 cursor-pointer ${isSaved ? 'text-brand' : 'text-gray-600 dark:text-gray-300'}`}>
        <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} /> Save
      </button>
    </div>
  );
}
