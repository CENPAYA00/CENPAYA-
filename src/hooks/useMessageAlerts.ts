import { useCallback, useEffect, useState } from 'react';
import { supabaseApiRequest } from '../lib/supabaseApi';

/**
 * The Chat tab keeps its own unread-message count.
 * Message popups and browser notifications are handled by the app-wide notification center.
 */
export function useMessageAlerts(me: string | null) {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!me) { setUnread(0); return; }
    try {
      const result = await supabaseApiRequest<{ data: { unread_count?: number } }>('/api/chat/alerts');
      setUnread(Math.max(0, Number(result.data?.unread_count || 0)));
    } catch {
      // Keep the last known count during temporary network interruptions.
    }
  }, [me]);

  useEffect(() => {
    if (!me) { setUnread(0); return; }
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 20000);
    return () => window.clearInterval(timer);
  }, [me, refresh]);

  return { unread };
}
