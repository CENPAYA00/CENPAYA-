import { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MoreVertical, Palette, ChevronDown } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { useSound } from '../contexts/sound';
import ReadReceipt from '../components/ReadReceipt';
import ChatMenus from '../components/ChatMenus';
import { VoiceBubble, ChatVideoBubble } from '../components/ChatMedia';
import { RichComposer } from '../components/RichComposer';
import { resolveTheme, ChatThemeKey } from '../lib/chatThemes';
import { dayLabel } from '../lib/chatMedia';
import { useChatSender } from '../lib/useChatSender';

export default function ChatThread() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { play } = useSound();

  const [messages, setMessages] = useState<any[]>([]);
  const [otherUser, setOtherUser] = useState<any>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [actionMessage, setActionMessage] = useState<any>(null);
  const [themeKey, setThemeKey] = useState<ChatThemeKey>('emerald');
  const [isAway, setIsAway] = useState(false);
  const [showForward, setShowForward] = useState<any>(null);
  const [showReport, setShowReport] = useState(false);
  const [forwardTargets, setForwardTargets] = useState<any[]>([]);
  const [disappearing, setDisappearing] = useState<number | null>(null);

  const parentRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const theme = resolveTheme(themeKey);

  const {
    sendText, sendImages, sendFiles, sendVideo, sendVoice,
    deleteVideoForMe, deleteVideoForEveryone,
  } = useChatSender({ threadId: id, userId, setMessages, setIsAway });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (!id) { setLoading(false); return; }
        const me = await supabaseApiRequest<{ user: { id: string } }>('/api/me');
        if (!active) return;
        const myId = me.user.id;
        setUserId(myId);

        const [profileResult, messagesResult] = await Promise.all([
          supabaseApiRequest<{ data: any }>(`/api/chat/threads/${encodeURIComponent(id)}/peer`).catch(() => ({ data: null })),
          supabaseApiRequest<{ data: any[] }>(`/api/chat/threads/${encodeURIComponent(id)}/messages?limit=100`).catch(() => ({ data: [] })),
        ]);
        if (!active) return;
        setOtherUser(profileResult.data || null);
        setMessages((messagesResult.data || []).map((m: any) => ({
          ...m, body: m.message_text ?? m.body ?? '', message_type: m.message_type || 'text',
          created_at: m.created_at, status: m.status || 'sent',
        })));
        setLoading(false);
        await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(id)}/read`, { method: 'POST' }).catch(() => {});
      } catch (error: any) {
        if (active) { console.error('[ChatThread] load failed', error); setLoading(false); }
      }
    };
    void load();
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!id || !userId) return;
    let active = true;
    const poll = window.setInterval(async () => {
      if (!active) return;
      try {
        const result = await supabaseApiRequest<{ data: any[] }>(`/api/chat/threads/${encodeURIComponent(id)}/messages?limit=100`);
        if (!active) return;
        const incoming = (result.data || []).map((m: any) => ({
          ...m, body: m.message_text ?? m.body ?? '', message_type: m.message_type || 'text', status: m.status || 'sent',
        }));
        setMessages(prev => {
          const previousById = new Map(prev.map(m => [m.id, m]));
          const known = new Set(previousById.keys());
          const additions = incoming.filter(m => !known.has(m.id));
          if (additions.some(m => m.sender_id !== userId)) play('message_received');

          // Refresh delivery/read receipts and remote deletions for messages already on screen.
          const merged = incoming.map(message => ({
            ...(previousById.get(message.id) || {}),
            ...message,
          }));
          const incomingIds = new Set(incoming.map(message => message.id));
          const pendingLocal = prev.filter(message =>
            String(message.id).startsWith('temp-') && !incomingIds.has(message.id)
          );
          return [...merged, ...pendingLocal].sort((a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
        });
      } catch { /* keep current visible */ }
    }, 5000);
    return () => { active = false; window.clearInterval(poll); };
  }, [id, userId, play]);

  const rows = useMemo(() => {
    const r: any[] = [];
    messages.forEach((m, i) => {
      const prev = messages[i - 1];
      const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
      if (newDay) r.push({ kind: 'day', key: `d-${m.created_at}`, label: dayLabel(m.created_at) });
      r.push({ kind: 'msg', key: m.id, msg: m });
    });
    return r;
  }, [messages]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (i) => (rows[i]?.kind === 'day' ? 40 : 60),
    overscan: 5,
  });

  const scrollToBottom = useCallback((smooth = false) => {
    if (rows.length) rowVirtualizer.scrollToIndex(rows.length - 1, { align: 'end', behavior: smooth ? 'smooth' : 'auto' });
  }, [rows.length, rowVirtualizer]);

  useEffect(() => {
    if (!isAway && rows.length > 0) scrollToBottom();
  }, [rows.length, scrollToBottom, isAway]);

  const applyTheme = async (k: ChatThemeKey) => {
    setThemeKey(k);
    if (!id || !userId) return;
    await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(id)}/settings`, { method: 'PATCH', body: JSON.stringify({ chat_theme: k }) });
  };

  const setDisappearingSeconds = async (seconds: number | null) => {
    if (!id) return;
    try { await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(id)}/settings`, { method: 'PATCH', body: JSON.stringify({ disappearing_seconds: seconds }) }); } catch (error: any) { alert(error.message); return; }
    setDisappearing(seconds);
    setShowChatMenu(false);
  };

  const deleteMsg = async () => {
    if (!actionMessage) return;
    if (!window.confirm('Delete this message?')) return;
    const deleteMode = actionMessage.sender_id === userId ? 'everyone' : 'me';
    await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(id || '')}/messages/${encodeURIComponent(actionMessage.id)}?for=${deleteMode}`, { method: 'DELETE' });
    setMessages(prev => prev.filter(x => x.id !== actionMessage.id));
    setActionMessage(null);
  };

  const openForward = async () => {
    if (!actionMessage) return;
    try {
      const result = await supabaseApiRequest<{ data: any[] }>(`/api/chat/threads/${encodeURIComponent(id || '')}/forward-targets`);
      setForwardTargets(result.data || []);
      setShowForward(actionMessage);
      setActionMessage(null);
    } catch (error: any) { alert(error.message || 'Could not load conversations'); }
  };

  const doForward = async (channelId: string) => {
    if (!showForward) return;
    try { await supabaseApiRequest('/api/chat/messages/' + encodeURIComponent(showForward.id) + '/forward', { method: 'POST', body: JSON.stringify({ thread_id: channelId }) }); } catch (error: any) { alert(error.message || 'Forward failed'); return; }
    setShowForward(null);
    alert('Forwarded');
  };

  const deleteConversation = async () => {
    if (!id) return;
    if (!window.confirm('Delete this conversation for you? The other person keeps their copy.')) return;
    try { await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(id)}/leave`, { method: 'POST' }); } catch (error: any) { alert(error.message); return; }
    navigate('/chat');
  };

  const blockUser = async () => {
    if (!otherUser?.id) return;
    if (!window.confirm(`Block @${otherUser.username}?`)) return;
    try { await supabaseApiRequest('/api/me/blocked-users', { method: 'POST', body: JSON.stringify({ user_id: otherUser.id }) }); } catch (error: any) { alert(error.message); return; }
    alert(`@${otherUser.username} blocked`);
    setShowChatMenu(false);
  };

  if (loading) return <div className="p-4 text-center text-xs text-mute">Loading...</div>;

  return (
    <div className={`flex flex-col h-[100dvh] fixed inset-0 z-[100] ${theme.bg} ${theme.bgDark}`}>
      <header className="bg-gradient-to-r from-brand to-brand-dark text-white px-4 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-3 flex items-center gap-3 shrink-0 shadow-md z-20">
        <button onClick={() => navigate('/chat')} className="cursor-pointer"><ArrowLeft size={20} /></button>
        <div className="w-10 h-10 bg-white/15 rounded-full flex items-center justify-center text-sm font-bold overflow-hidden">
          {otherUser?.avatar_url ? <img src={otherUser.avatar_url} className="w-full h-full object-cover" /> : otherUser?.username?.[0]?.toUpperCase() || 'U'}
        </div>
        <div className="flex-1">
          <p className="text-[15px] font-bold">@{otherUser?.username || 'Chat'}</p>
        </div>
        <button onClick={() => setShowThemePicker(true)} className="mr-2 cursor-pointer"><Palette size={20} /></button>
        <button onClick={() => setShowChatMenu(true)} className="cursor-pointer"><MoreVertical size={20} /></button>
      </header>

      <main ref={parentRef} className="flex-1 overflow-y-auto p-4 relative" onScroll={() => parentRef.current && setIsAway(parentRef.current.scrollHeight - parentRef.current.scrollTop - parentRef.current.clientHeight > 150)} style={{ overscrollBehavior: 'contain' }}>
        <div style={{ height: rowVirtualizer.getTotalSize(), width: '100%', position: 'relative' }}>
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const r = rows[virtualRow.index];
            if (r.kind === 'day') {
              return (
                <div key={r.key} data-index={virtualRow.index} ref={rowVirtualizer.measureElement} style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${virtualRow.start}px)`, paddingBottom: '8px' }}>
                  <div className="flex justify-center py-2"><span className="bg-white/80 dark:bg-black/40 text-mute text-[12px] font-bold px-3 py-1 rounded-full shadow-sm">{r.label}</span></div>
                </div>
              );
            }
            const m = r.msg;
            const mine = m.sender_id === userId;
            const isPending = String(m.id).startsWith('temp-');
            const isFailed = m.status === 'failed';

            return (
              <div key={r.key} data-index={virtualRow.index} ref={rowVirtualizer.measureElement} style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${virtualRow.start}px)`, paddingBottom: '8px' }}>
                <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    onClick={() => !isPending && setActionMessage(m)}
                    className={`max-w-[80%] rounded-2xl text-[15px] ${isPending ? 'opacity-70' : ''} ${
                      mine ? `${theme.bubbleMine} rounded-br-sm` : `${theme.bubbleTheirs} ${theme.bubbleTheirsDark} rounded-bl-sm shadow-sm`
                    } ${m.message_type === 'image' ? 'p-1.5' : 'px-4 py-2.5'}`}
                  >
                    {m.message_type === 'file' ? (
                      <div className="min-w-[210px] max-w-[260px] rounded-xl bg-black/5 dark:bg-white/5 p-3">
                        {(m.attachments || []).map((file: any, i: number) => (
                          <a key={file.id || i} href={file.url || undefined} download={file.name} className="flex items-center gap-2 text-inherit no-underline">
                            <span className="w-9 h-9 rounded-lg bg-brand/15 text-brand flex items-center justify-center text-[10px] font-bold shrink-0">FILE</span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-semibold truncate">{file.name}</span>
                              <span className="block text-[10px] opacity-70">{file.size ? (Number(file.size) / 1048576).toFixed(2) + ' MB' : 'Attachment'}</span>
                            </span>
                            <span className="text-xs underline">Download</span>
                          </a>
                        ))}
                        {m.status === 'failed' && <span className="text-[10px] text-red-500">{m.error || 'Upload failed'}</span>}
                      </div>
                    ) : m.message_type === 'video' && m.video_asset_id ? (
                      <ChatVideoBubble videoId={m.video_asset_id} duration={m.media_duration_seconds || 0} mine={mine}
                        onDeleteForMe={() => void deleteVideoForMe(m)} onDeleteForEveryone={() => void deleteVideoForEveryone(m)} />
                    ) : m.message_type === 'video' ? (
                      <span data-no-translate>{m.error || (isFailed ? 'Video upload failed.' : 'Uploading video…')}</span>
                    ) : m.message_type === 'voice_note' && m.media_url ? (
                      <VoiceBubble src={m.media_url} duration={m.media_duration_seconds || 0} />
                    ) : m.message_type === 'image' && m.media_url ? (
                      <img src={m.media_url} className="w-48 h-48 object-cover rounded-xl" />
                    ) : m.message_type === 'shared_post' ? (
                      <span data-no-translate>Shared post is no longer available.</span>
                    ) : (
                      <span data-no-translate>{m.body}</span>
                    )}

                    {mine && (
                      <div className="flex justify-end mt-1">
                        {isFailed ? <span className="text-[9px] text-red-300">Failed</span> : isPending ? <span className="w-2 h-2 rounded-full bg-white/50 animate-pulse" /> : <ReadReceipt delivered={!!m.delivered_at} read={!!m.read_at} />}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {isAway && (
        <button onClick={() => { setIsAway(false); scrollToBottom(true); }} className="absolute right-6 bottom-24 w-12 h-12 bg-white dark:bg-darkcard rounded-full shadow-lg flex items-center justify-center text-brand z-30">
          <ChevronDown size={24} />
        </button>
      )}

      <div className="flex items-center gap-2 px-3 py-2 border-t border-gray-100 dark:border-darkline bg-white dark:bg-darkcard">
        <input ref={fileInputRef} type="file" multiple className="hidden" onChange={e => void sendFiles(e.target.files)} />
        <input ref={videoInputRef} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska" className="hidden" onChange={e => { void sendVideo(e.target.files?.[0] || null); if (videoInputRef.current) videoInputRef.current.value = ""; }} />
        <button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-full px-3 py-2 text-xs font-semibold text-brand border border-brand/30">Attach file</button>
        <button type="button" onClick={() => videoInputRef.current?.click()} className="rounded-full px-3 py-2 text-xs font-semibold text-brand border border-brand/30">Send video</button>
        <span className="text-[10px] text-gray-500">Files up to 100 MB · videos up to 3 minutes</span>
      </div>
      <RichComposer onSendText={sendText} onPickImages={sendImages} onVoice={sendVoice} />

      <ChatMenus
        showChatMenu={showChatMenu} setShowChatMenu={setShowChatMenu}
        showThemePicker={showThemePicker} setShowThemePicker={setShowThemePicker}
        actionMessage={actionMessage} setActionMessage={setActionMessage}
        showForward={showForward} setShowForward={setShowForward}
        showReport={showReport} setShowReport={setShowReport}
        forwardTargets={forwardTargets}
        otherUser={otherUser}
        disappearing={disappearing}
        themeKey={themeKey}
        applyTheme={applyTheme}
        setDisappearingSeconds={setDisappearingSeconds}
        blockUser={blockUser}
        deleteConversation={deleteConversation}
        openForward={openForward}
        deleteMsg={deleteMsg}
        doForward={doForward}
      />
    </div>
  );
    }
