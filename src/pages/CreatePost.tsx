import { useState, useRef, useEffect } from 'react';
import { getCenPayaGatewayUrl, getSupabaseAccessToken, supabaseApiRequest } from '../lib/supabaseApi';
import { useNavigate } from 'react-router-dom';
import { getCachedUser, setCached } from '../lib/cache';
import { ArrowLeft, Image as ImageIcon, X, Palette, Smile, Video, FileText, Zap } from 'lucide-react';
import { compressImage } from '../utils/compressImage';
import { BACKGROUNDS, getBackground } from '../lib/postBackgrounds';
import { useI18n } from '../contexts/i18n';
import TagPeople from '../components/TagPeople';
import FeelingPicker from '../components/FeelingPicker';
import { FeelingOption } from '../lib/feelingOptions';

const LONG_TEXT_LIMIT = 150;
const ABSOLUTE_CHAR_LIMIT = 1000;

export default function CreatePost() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const documentRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const [user, setUser] = useState<any>(null);
  const [content, setContent] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [documents, setDocuments] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [swatchId, setSwatchId] = useState<string>('default');
  const [taggedUsers, setTaggedUsers] = useState<any[]>([]);
  const [showColorBar, setShowColorBar] = useState(false);
  const [showFeeling, setShowFeeling] = useState(false);
  const [feeling, setFeeling] = useState<{ kind: 'feeling' | 'activity'; option: FeelingOption } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [boostAfterPublish, setBoostAfterPublish] = useState(false);

  useEffect(() => {
    let mounted = true;
    getCachedUser().then(u => { if (mounted) setUser(u); });
    supabaseApiRequest<{ value?: string }>('/api/app-settings/video_posts_enabled').then(result => { if (mounted) setVideoEnabled(result.value === 'true'); }).catch(() => { if (mounted) setVideoEnabled(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    return () => { previews.forEach(p => URL.revokeObjectURL(p)); };
  }, [previews]);

  const hasImages = images.length > 0;
  const isLongText = content.length > LONG_TEXT_LIMIT;
  const colorAllowed = !hasImages && !isLongText;
  const bg = colorAllowed ? getBackground(swatchId) : BACKGROUNDS[0];
  const isColorActive = bg.id !== 'default';
  const isImageTheme = !!bg.image;

  const canvasStyle: React.CSSProperties = (() => {
    if (!isColorActive || !colorAllowed) return {};
    if (bg.id === 'pink')           return { backgroundColor: '#E40046', color: '#ffffff' };
    if (bg.id === 'charcoal')       return { backgroundColor: '#1C1E21', color: '#ffffff' };
    if (bg.id === 'blue')           return { backgroundColor: '#1877F2', color: '#ffffff' };
    if (bg.id === 'maroon')         return { backgroundColor: '#6B1426', color: '#ffffff' };
    if (bg.id === 'purple-magenta') return { backgroundImage: 'linear-gradient(135deg, #7F00FF, #E100FF)', color: '#ffffff' };
    if (bg.id === 'sunset')         return { backgroundImage: 'linear-gradient(45deg, #FF416C, #FF4B2B)', color: '#ffffff' };
    if (bg.id === 'cyan-blue')      return { backgroundImage: 'linear-gradient(180deg, #00B4DB, #0083B0)', color: '#ffffff' };
    if (bg.image)                   return { backgroundImage: `url(${bg.image})`, backgroundSize: 'cover', backgroundPosition: 'center', color: '#ffffff' };
    return {};
  })();

  const handleFilePick = (files: FileList) => {
    const arr = Array.from(files);
    const next = [...images, ...arr].slice(0, 10);
    setImages(next);
    setPreviews(next.map(f => URL.createObjectURL(f)));
    setSwatchId('default');
    setShowColorBar(false);
  };

  const removeImage = (idx: number) => {
    const next = images.filter((_, i) => i !== idx);
    setImages(next);
    setPreviews(next.map(f => URL.createObjectURL(f)));
  };

  const handlePost = async () => {
    setErrorMsg('');
    if (!content.trim() && images.length === 0 && documents.length === 0 && !videoFile) {
      setSwatchId('default');
      return setErrorMsg('Write something or add media.');
    }
    const me = user || await getCachedUser();
    if (!me) return setErrorMsg('You must be logged in.');

    setLoading(true);
    try {
      const urls: string[] = [];
      let uploadedVideoId: string | null = null;
      
      for (const img of images) {
        const compressed = await compressImage(img);
        const form = new FormData();
        form.append('file', compressed, compressed.name || 'post-image.jpg');
        form.append('folder', 'posts');
        const token = getSupabaseAccessToken();
        const response = await fetch(getCenPayaGatewayUrl('/api/posts/media'), {
          method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form,
        });
        const uploaded = await response.json().catch(() => ({}));
        if (!response.ok || !uploaded.url) throw new Error(uploaded.error || 'Image upload failed');
        urls.push(uploaded.url as string);
      }

      const documentUrls: string[] = [];
      for (const file of documents) {
        const form = new FormData(); form.append("file", file, file.name); form.append("folder", "posts");
        const token = getSupabaseAccessToken();
        const response = await fetch(getCenPayaGatewayUrl("/api/posts/media"), { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
        const uploaded = await response.json().catch(() => ({}));
        if (!response.ok || !uploaded.url) throw new Error(uploaded.error || "Document upload failed");
        documentUrls.push(uploaded.url as string);
      }

      if (videoFile) {
        const intent = await supabaseApiRequest<{ data: { video_id: string; upload_url: string; headers: Record<string, string> } }>('/api/videos/upload-intent', {
          method: 'POST', body: JSON.stringify({ filename: videoFile.name, mime_type: videoFile.type, size_bytes: videoFile.size }),
        });
        const put = await fetch(intent.data.upload_url, { method: 'PUT', headers: intent.data.headers, body: videoFile });
        if (!put.ok) throw new Error('Video upload failed');
        uploadedVideoId = intent.data.video_id;
        await supabaseApiRequest('/api/videos/' + encodeURIComponent(uploadedVideoId) + '/complete', { method: 'POST' });
        let ready = false;
        for (let attempt = 0; attempt < 180; attempt++) {
          await new Promise(resolve => window.setTimeout(resolve, 5000));
          const status = await supabaseApiRequest<{ data: { status: string } }>('/api/videos/' + encodeURIComponent(uploadedVideoId) + '/status');
          if (status.data.status === 'ready') { ready = true; break; }
          if (status.data.status === 'failed') throw new Error('Video processing failed. Your original upload is retained.');
        }
        if (!ready) throw new Error('Video is still processing. Return to Reels later; do not upload it again.');
        const published = await supabaseApiRequest<{ data: { post_id: string } }>('/api/videos/publish', { method: 'POST', body: JSON.stringify({ video_id: uploadedVideoId, content: content.trim() }) });
        setCached('home_posts_for_you', null);
        setCached('home_posts_following', null);
        navigate(boostAfterPublish ? `/boosted?type=post&id=${encodeURIComponent(published.data.post_id)}` : '/reels');
        return;
      }

      const postType = urls.length > 0 ? 'image' : 'text';
      
      // FIX: Send arrays as actual arrays. The backend handles the JSONB conversion.
      // The error you saw was likely because the backend wasn't routing to the correct function.
      const result = await supabaseApiRequest<{ id: string }>('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          content: content.trim(),
          post_type: postType,
          visibility: 'public',
          media_urls: urls, 
          document_urls: documentUrls,
          image_url: urls.join(','),
          background_id: isColorActive ? bg.id : null,
          feeling: feeling?.option.label || null,
          feeling_emoji: feeling?.option.emoji || null,
          feeling_kind: feeling?.kind || null,
          tagged_user_ids: taggedUsers.map((tagged: any) => tagged.id),
        }),
      });
      
      setCached('home_posts_for_you', null);
      setCached('home_posts_following', null);
      navigate(boostAfterPublish ? `/boosted?type=post&id=${encodeURIComponent(result.id)}` : '/home');
    } catch (e: any) {
      setErrorMsg(e.message);
    }
    setLoading(false);
  };

  const pickColor = (id: string) => {
    setSwatchId(id);
    setTimeout(() => textRef.current?.focus(), 50);
  };

  const textColor = isColorActive || isImageTheme ? 'text-white' : 'text-gray-800 dark:text-gray-100';

  return (
    <div className="px-3 py-3 pb-24">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate(-1)} className="text-brand cursor-pointer"><ArrowLeft size={18} /></button>
        <h1 className="text-base font-bold text-navy dark:text-white">{t('create_post')}</h1>
      </div>

      <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm overflow-hidden border border-gray-100 dark:border-darkline">
        <div className="flex items-center gap-2 p-3">
          <div className="w-9 h-9 bg-accent/15 rounded-full flex items-center justify-center text-accent font-bold text-sm">
            {user?.username?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1">
            <p className="text-[11px] font-bold text-navy dark:text-white">@{user?.username || 'You'}</p>
            {feeling ? (
              <p className="text-[10px] text-gray-500">is {feeling.kind === 'feeling' ? 'feeling' : ''} {feeling.option.emoji} {feeling.option.label}</p>
            ) : (
              <p className="text-[9px] text-gray-500">Public ▾</p>
            )}
          </div>
          {feeling && <button onClick={() => setFeeling(null)} className="text-gray-500 cursor-pointer"><X size={14} /></button>}
        </div>

        <div
          style={canvasStyle}
          className={`w-full min-h-[200px] ${!isColorActive ? 'bg-white dark:bg-darkcard' : ''}`}
        >
          <textarea
            ref={textRef}
            value={content}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setContent(e.target.value.slice(0, ABSOLUTE_CHAR_LIMIT))}
            placeholder={t('whats_on_your_mind')}
            rows={9}
            style={{ 
              backgroundColor: 'transparent', 
              backgroundImage: 'none',
              border: 'none', 
              outline: 'none', 
              boxShadow: 'none',
              color: isColorActive ? '#ffffff' : 'inherit',
              caretColor: isColorActive ? '#ffffff' : 'auto'
            }}
            className={`w-full px-4 py-5 text-[16px] leading-7 resize-none min-h-[200px] bg-transparent ${textColor} ${
              isColorActive ? 'text-center font-bold text-[20px] placeholder-white/70' : ''
            }`}
          />

          {previews.length > 0 && (
            <div className="p-3 bg-white dark:bg-darkcard">
              <div className={`grid gap-1.5 ${previews.length === 1 ? 'grid-cols-1' : previews.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {previews.map((src, i) => (
                  <div key={i} className="relative">
                    <img src={src} alt="" className="w-full h-32 object-cover rounded-lg" />
                    <button onClick={() => removeImage(i)} className="absolute top-1.5 right-1.5 w-6 h-6 bg-black/70 text-white rounded-full flex items-center justify-center cursor-pointer"><X size={13} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {colorAllowed && showColorBar && (
          <div className="border-t border-gray-100 dark:border-darkline bg-white dark:bg-darkcard">
            <div className="flex gap-2.5 px-4 py-4 overflow-x-auto scrollbar-hide">
              {BACKGROUNDS.map(sw => {
                const active = sw.id === swatchId;
                const swStyle: React.CSSProperties = (() => {
                  if (sw.id === 'default')        return { backgroundColor: '#FFFFFF' };
                  if (sw.id === 'pink')           return { backgroundColor: '#E40046' };
                  if (sw.id === 'charcoal')       return { backgroundColor: '#1C1E21' };
                  if (sw.id === 'blue')           return { backgroundColor: '#1877F2' };
                  if (sw.id === 'maroon')         return { backgroundColor: '#6B1426' };
                  if (sw.id === 'purple-magenta') return { backgroundImage: 'linear-gradient(135deg, #7F00FF, #E100FF)' };
                  if (sw.id === 'sunset')         return { backgroundImage: 'linear-gradient(45deg, #FF416C, #FF4B2B)' };
                  if (sw.id === 'cyan-blue')      return { backgroundImage: 'linear-gradient(180deg, #00B4DB, #0083B0)' };
                  if (sw.image)                   return { backgroundImage: `url(${sw.image})`, backgroundSize: 'cover', backgroundPosition: 'center' };
                  return {};
                })();
                return (
                  <button key={sw.id} onClick={() => pickColor(sw.id)} aria-label={sw.label} style={swStyle}
                    className={`w-12 h-12 rounded-full shrink-0 border border-white/20 ${active ? 'ring-2 ring-accent ring-offset-2 ring-offset-white dark:ring-offset-darkcard scale-105' : 'active:scale-95'}`}
                  />
                );
              })}
            </div>
          </div>
        )}

        <div className="border-t border-gray-100 dark:border-darkline px-3 py-3">
          <TagPeople selected={taggedUsers} onChange={setTaggedUsers} />
        </div>

        <div className="border-t border-gray-100 dark:border-darkline px-3 py-3 flex items-center gap-2 overflow-x-auto scrollbar-hide">
          <button onClick={() => documentRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-600 dark:text-gray-300 rounded-lg shrink-0 cursor-pointer"><FileText size={16}/> Documents</button>
          <button onClick={() => fileRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-600 dark:text-gray-300 rounded-lg shrink-0 cursor-pointer">
            <ImageIcon size={16} /> {t('add_photos')}
          </button>
          
          {videoEnabled && (
            <button onClick={() => videoRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-600 dark:text-gray-300 rounded-lg shrink-0 cursor-pointer">
              <Video size={16} /> Video
            </button>
          )}

          <button onClick={() => setShowFeeling(true)} className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-600 dark:text-gray-300 rounded-lg shrink-0 cursor-pointer">
            <Smile size={16} /> {t('feeling')}
          </button>
          {colorAllowed && (
            <button onClick={() => setShowColorBar(v => !v)} className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-600 dark:text-gray-300 rounded-lg shrink-0 cursor-pointer">
              <Palette size={16} /> {t('background')}
            </button>
          )}
        </div>

        <div className="flex items-center justify-between px-4 pb-3">
          <p className="text-[10px] text-gray-400">{isLongText ? t('colors_disabled') : t('colors_available')}</p>
          <p className="text-[10px] text-gray-400">{content.length}/{ABSOLUTE_CHAR_LIMIT}</p>
        </div>
      </div>

      <input ref={documentRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.rtf,.json,.xml,.zip,.7z,.rar,.gz,.odt,.ods,.odp" multiple className="hidden" onChange={e=>{const selected=Array.from(e.target.files||[]);const valid=selected.filter(f=>f.size>0&&f.size<=100*1024*1024);if(valid.length!==selected.length)setErrorMsg("Each document must be no larger than 100 MB.");setDocuments(prev=>[...prev,...valid].slice(0,5));e.target.value="";}} />
      {documents.length>0&&<div className="px-3 pb-3 space-y-2">{documents.map((file,index)=><div key={index} className="flex items-center gap-2 text-xs bg-gray-50 dark:bg-darkbg rounded-lg p-2"><FileText size={16}/><span className="flex-1 truncate">{file.name} · {(file.size/1048576).toFixed(1)} MB</span><button type="button" onClick={()=>setDocuments(prev=>prev.filter((_,i)=>i!==index))}><X size={14}/></button></div>)}</div>}
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.files && handleFilePick(e.target.files)} />
      <input ref={videoRef} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska" className="hidden" onChange={e => { const f=e.target.files?.[0] || null; if (f && f.size > 500*1024*1024) { setErrorMsg('Video must not exceed 500 MB'); return; } setVideoFile(f); setImages([]); setPreviews([]); setSwatchId('default'); }} />
      {videoFile && <div className="mt-3 rounded-lg bg-gray-100 dark:bg-darkbg p-3 text-xs flex items-center justify-between"><span className="truncate">{videoFile.name} · {(videoFile.size/1048576).toFixed(1)} MB</span><button onClick={() => setVideoFile(null)} className="text-red-500"><X size={14}/></button></div>}

      {errorMsg && <div className="bg-red-50 border border-red-200 text-red-600 text-[11px] p-3 rounded-lg mt-3">{errorMsg}</div>}

      <label className="mt-4 flex items-center gap-2 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard p-3 cursor-pointer">
        <input type="checkbox" checked={boostAfterPublish} onChange={e => setBoostAfterPublish(e.target.checked)} className="accent-[#12935a]" />
        <span className="flex-1 text-[11px] font-semibold text-navy dark:text-white">Boost this post after publishing</span>
        <Zap size={15} className="text-accent" />
      </label>
      <p className="text-[9px] text-gray-400 mt-1">You will choose a boost plan and confirm payment on the next step.</p>

      <button onClick={handlePost} disabled={loading || (!content.trim() && images.length === 0 && documents.length===0 && !videoFile)} className="w-full bg-[#12935a] text-white font-bold py-3.5 rounded-xl text-[14px] mt-4 disabled:opacity-50 uppercase tracking-wide cursor-pointer">
        {loading ? t('posting') : t('post')}
      </button>

      {showFeeling && <FeelingPicker onClose={() => setShowFeeling(false)} onPick={(kind, option) => { setFeeling({ kind, option }); setShowFeeling(false); }} />}
    </div>
  );
                        }
