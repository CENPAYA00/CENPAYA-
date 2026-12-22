import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, Check, MessageCircle, ShoppingBag, ShieldCheck } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { useI18n } from '../contexts/i18n';

type Notif = {
  id: string;
  notification_type: string;
  category?: string | null;
  priority?: string | null;
  entity_type: string | null;
  entity_id: string | null;
  title: string;
  body: string | null;
  link_url?: string | null;
  data?: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
};

function notificationPath(item: Notif): string | null {
  if (item.link_url && item.link_url.startsWith("/") && !item.link_url.startsWith("//")) return item.link_url;
  if (!item.entity_id) return null;
  switch (item.entity_type) {
    case 'post': return `/post/${item.entity_id}`;
    case 'listing':
    case 'marketplace_listing': return `/listing/${item.entity_id}`;
    case 'user':
    case 'profile': return `/seller/${item.entity_id}`;
    case 'chat':
    case 'thread': return `/chat/${item.entity_id}`;
    default: return null;
  }
}

function isCommerceNotification(item: Notif): boolean {
  const category = (item.category || '').toLowerCase();
  const type = (item.notification_type || '').toLowerCase();
  const socialCategories = new Set(['social', 'comments', 'followers', 'friends', 'mentions']);
  const socialTypes = new Set(['post_like', 'post_comment', 'new_follower', 'follow', 'mention', 'comment', 'like']);
  if (socialCategories.has(category) || socialTypes.has(type) || item.entity_type === 'post') return false;
  const destination = item.link_url || '';
  if (/^\/(?:post|reels|follow)(?:\/|\?|$)/.test(destination)) return false;
  return true;
}

function CategoryIcon({ category }: { category?: string | null }) {
  const cls = "w-4 h-4";
  switch (category) {
    case 'chat': return <MessageCircle className={cls} />;
    case 'orders': return <ShoppingBag className={cls} />;
    case 'security': return <ShieldCheck className={cls} />;
    default: return <Bell className={cls} />;
  }
}

export default function Notifications() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const result = await supabaseApiRequest<{ data: Notif[] }>('/api/notifications?limit=50');
      setItems((result.data || []).filter(isCommerceNotification));
    } catch (error) {
      console.error('Could not load notifications:', error);
      setItems([]);
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const markOneRead = async (item: Notif) => {
    if (item.is_read) return;
    try {
      await supabaseApiRequest(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'POST' });
      setItems(prev => prev.map(n => n.id === item.id ? { ...n, is_read: true } : n));
    } catch (error) { console.error('Could not mark notification read:', error); }
  };

  const markAllRead = async () => {
    if (!items.some(item => !item.is_read) || busy) return;
    setBusy(true);
    try {
      await supabaseApiRequest('/api/notifications/read-all', { method: 'POST' });
      setItems(prev => prev.map(item => ({ ...item, is_read: true })));
    } catch (error) { console.error('Could not mark notifications read:', error); }
    finally { setBusy(false); }
  };

  const openOne = async (item: Notif) => {
    await markOneRead(item);
    const path = notificationPath(item);
    if (path) navigate(path);
  };

  if (loading) return <div className="p-4 text-center text-xs">{t('loading')}</div>;

  return (
    <div className="px-3 py-3 pb-24">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate(-1)} className="text-brand"><ArrowLeft size={18} /></button>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-bold text-navy dark:text-white">{t('notifications')}</h1>
          <p className="text-[10px] text-gray-500 dark:text-gray-400">Updates from across CenPaya</p>
        </div>
        {items.some(n => !n.is_read) && (
          <button onClick={markAllRead} disabled={busy} className="text-[10px] font-bold text-accent flex items-center gap-1 disabled:opacity-50">
            <Check size={11} /> {busy ? 'Saving…' : t('mark_all_read')}
          </button>
        )}
      </div>
      {items.length === 0 && (
        <div className="bg-white dark:bg-darkcard rounded-2xl p-6 text-center shadow-sm">
          <Bell size={28} className="mx-auto text-gray-400 mb-2" />
          <p className="text-[11px] font-bold text-navy dark:text-white">{t('no_notifications')}</p>
          <p className="text-[10px] text-gray-500 mt-1">Order, payment, chat, dispute and account alerts will appear here.</p>
        </div>
      )}
      {items.map(item => (
        <button key={item.id} onClick={() => openOne(item)}
          className={`w-full text-left bg-white dark:bg-darkcard rounded-2xl shadow-sm mb-2 p-3 flex items-start gap-3 border border-transparent ${item.is_read ? 'opacity-70' : 'border-accent/20'}`}>
          <div className="w-9 h-9 rounded-full bg-accent/15 flex items-center justify-center text-accent shrink-0"><CategoryIcon category={item.category} /></div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold text-navy dark:text-white flex-1">{item.title}</p>
              {item.priority === 'urgent' && <span className="text-[8px] font-bold uppercase text-rose-600">Urgent</span>}
            </div>
            {item.body && <p className="text-[10px] text-gray-600 dark:text-gray-300 mt-0.5 line-clamp-2">{item.body}</p>}
            <p className="text-[9px] text-gray-400 mt-1">{new Date(item.created_at).toLocaleString()}</p>
          </div>
          {!item.is_read && <span className="w-2 h-2 rounded-full bg-accent mt-1 shrink-0" />}
        </button>
      ))}
    </div>
  );
}
