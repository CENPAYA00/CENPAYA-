import { useCallback } from 'react';
import { supabaseApiRequest } from './supabaseApi';
import { compressChatImage, uploadChatMedia } from './chatMedia';
import { getVideoDurationSeconds } from '../utils/listingVideo';

type Args = {
  threadId: string | undefined;
  userId: string | null;
  setMessages: React.Dispatch<React.SetStateAction<any[]>>;
  setIsAway: (v: boolean) => void;
};

export function useChatSender({ threadId, userId, setMessages, setIsAway }: Args) {
  const sendText = useCallback(async (text: string) => {
    if (!text.trim() || !userId || !threadId) return;
    const tempId = `temp-${Date.now()}`;
    setMessages(prev => [...prev, { id: tempId, channel_id: threadId, sender_id: userId, body: text, message_type: 'text', created_at: new Date().toISOString(), status: 'sending' }]);
    setIsAway(false);
    try {
      const result = await supabaseApiRequest<{ id: string }>(`/api/chat/threads/${encodeURIComponent(threadId)}/messages`, { method: 'POST', body: JSON.stringify({ message_text: text }) });
      setMessages(prev => prev.map(m => m.id === tempId ? { id: result.id, thread_id: threadId, sender_id: userId, body: text, message_type: 'text', created_at: new Date().toISOString(), status: 'sent' } : m));
    } catch {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed' } : m));
    }
  }, [threadId, userId, setMessages, setIsAway]);

  const sendImages = useCallback(async (files: File[]) => {
    if (!userId || !threadId) return;
    for (const f of files.slice(0, 10)) {
      const local = URL.createObjectURL(f);
      const tempId = `temp-img-${Date.now()}`;
      setMessages(prev => [...prev, { id: tempId, channel_id: threadId, sender_id: userId, body: '', message_type: 'image', media_url: local, created_at: new Date().toISOString(), status: 'sending' }]);
      setIsAway(false);
      try {
        const compressed = await compressChatImage(f);
        const url = await uploadChatMedia(compressed, `chat/${threadId}/images`, 'jpg');
        const result = await supabaseApiRequest<{ id: string }>(`/api/chat/threads/${encodeURIComponent(threadId)}/messages`, { method: 'POST', body: JSON.stringify({ message_text: '', media_url: url, message_type: 'image' }) });
        setMessages(prev => prev.map(m => m.id === tempId ? { id: result.id, thread_id: threadId, sender_id: userId, body: '', message_type: 'image', media_url: url, created_at: new Date().toISOString(), status: 'sent' } : m));
      } catch {
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed' } : m));
      }
    }
  }, [threadId, userId, setMessages, setIsAway]);

  const sendFiles = useCallback(async (files: FileList | null) => {
    if (!files || !userId || !threadId) return;
    for (const file of Array.from(files).slice(0, 5)) {
      if (file.size < 1 || file.size > 100 * 1024 * 1024) { alert('Each chat file must be between 1 byte and 100 MB.'); continue; }
      const tempId = `temp-file-${crypto.randomUUID()}`;
      setMessages(prev => [...prev, { id: tempId, thread_id: threadId, sender_id: userId, body: file.name, message_type: 'file', attachments: [{ name: file.name, mime_type: file.type, size: file.size }], created_at: new Date().toISOString(), status: 'sending' }]);
      setIsAway(false);
      try {
        const url = await uploadChatMedia(file, `chat/${threadId}/files`, file.name.split('.').pop() || 'bin');
        const result = await supabaseApiRequest<{ id: string }>(`/api/chat/threads/${encodeURIComponent(threadId)}/messages`, { method: 'POST', body: JSON.stringify({ message_text: '', message_type: 'file', attachment_url: url, attachment_name: file.name }) });
        setMessages(prev => prev.map(m => m.id === tempId ? { id: result.id, thread_id: threadId, sender_id: userId, body: file.name, message_type: 'file', attachments: [{ name: file.name, mime_type: file.type, size: file.size, url }], created_at: new Date().toISOString(), status: 'sent' } : m));
      } catch (error: any) {
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed', error: error?.message || 'Upload failed' } : m));
      }
    }
  }, [threadId, userId, setMessages, setIsAway]);

  const sendVideo = useCallback(async (file: File | null) => {
    if (!file || !userId || !threadId) return;
    if (!file.type.startsWith('video/') || file.size < 1 || file.size > 500 * 1024 * 1024) {
      alert('Choose a supported video up to 500 MB.');
      return;
    }
    const tempId = `temp-video-${crypto.randomUUID()}`;
    setMessages(prev => [...prev, { id: tempId, thread_id: threadId, sender_id: userId, body: 'Video', message_type: 'video', created_at: new Date().toISOString(), status: 'sending' }]);
    setIsAway(false);
    try {
      const duration = await getVideoDurationSeconds(file);
      if (duration > 180) throw new Error('Chat videos must be 3 minutes or shorter.');
      const intent = await supabaseApiRequest<{ data: { video_id: string; upload_url: string; method: string; headers: Record<string, string> } }>('/api/video-assets/upload-intent', {
        method: 'POST', body: JSON.stringify({ purpose: 'chat', related_id: threadId, mime_type: file.type, size_bytes: file.size, filename: file.name }),
      });
      const uploaded = await fetch(intent.data.upload_url, { method: intent.data.method, headers: intent.data.headers, body: file });
      if (!uploaded.ok) throw new Error('Video upload failed. Please try again.');
      await supabaseApiRequest(`/api/video-assets/${encodeURIComponent(intent.data.video_id)}/complete`, { method: 'POST', body: JSON.stringify({}) });
      let ready = false;
      for (let attempt = 0; attempt < 120; attempt++) {
        await new Promise(resolve => window.setTimeout(resolve, 3000));
        const status = await supabaseApiRequest<{ data: { status: string } }>(`/api/video-assets/${encodeURIComponent(intent.data.video_id)}/status`);
        if (status.data.status === 'ready') { ready = true; break; }
        if (status.data.status === 'failed') throw new Error('Video processing failed. Please upload another video.');
      }
      if (!ready) throw new Error('Video is still processing. Please try again shortly.');
      const result = await supabaseApiRequest<{ id: string }>(`/api/chat/threads/${encodeURIComponent(threadId)}/messages`, {
        method: 'POST', body: JSON.stringify({ message_text: '', message_type: 'video', video_asset_id: intent.data.video_id }),
      });
      setMessages(prev => prev.map(m => m.id === tempId ? { id: result.id, thread_id: threadId, sender_id: userId, body: 'Video', message_type: 'video', video_asset_id: intent.data.video_id, media_duration_seconds: 0, created_at: new Date().toISOString(), status: 'sent' } : m));
    } catch (error: any) {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed', error: error?.message || 'Video upload failed' } : m));
      alert(error?.message || 'Video upload failed');
    }
  }, [threadId, userId, setMessages, setIsAway]);

  const sendVoice = useCallback(async (blob: Blob, durationMs: number) => {
    if (!userId || !threadId) return;
    const local = URL.createObjectURL(blob);
    const tempId = `temp-voice-${Date.now()}`;
    setMessages(prev => [...prev, { id: tempId, channel_id: threadId, sender_id: userId, body: '', message_type: 'voice_note', media_url: local, media_duration_seconds: durationMs / 1000, created_at: new Date().toISOString(), status: 'sending' }]);
    setIsAway(false);
    try {
      const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
      const url = await uploadChatMedia(blob, `chat/${threadId}/voice`, ext);
      const result = await supabaseApiRequest<{ id: string }>(`/api/chat/threads/${encodeURIComponent(threadId)}/messages`, { method: 'POST', body: JSON.stringify({ message_text: '', media_url: url, media_duration_seconds: durationMs / 1000, message_type: 'voice_note' }) });
      setMessages(prev => prev.map(m => m.id === tempId ? { id: result.id, thread_id: threadId, sender_id: userId, body: '', message_type: 'voice_note', media_url: url, media_duration_seconds: durationMs / 1000, created_at: new Date().toISOString(), status: 'sent' } : m));
    } catch {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed' } : m));
    }
  }, [threadId, userId, setMessages, setIsAway]);

  const deleteVideoForMe = useCallback(async (message: any) => {
    if (!threadId) return;
    try {
      await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(message.id)}?for=me`, { method: 'DELETE' });
      setMessages(prev => prev.filter(m => m.id !== message.id));
    } catch (error: any) { alert(error.message || 'Could not delete this video for you'); }
  }, [threadId, setMessages]);

  const deleteVideoForEveryone = useCallback(async (message: any) => {
    if (!threadId) return;
    if (!window.confirm('Delete this video for everyone in the conversation?')) return;
    try {
      await supabaseApiRequest(`/api/chat/threads/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(message.id)}?for=everyone`, { method: 'DELETE' });
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, body: 'Message deleted', message_type: 'text', video_asset_id: null, status: 'deleted' } : m));
    } catch (error: any) { alert(error.message || 'Could not delete this video for everyone'); }
  }, [threadId, setMessages]);

  return {
    sendText, sendImages, sendFiles, sendVideo, sendVoice,
    deleteVideoForMe, deleteVideoForEveryone,
  };
}
