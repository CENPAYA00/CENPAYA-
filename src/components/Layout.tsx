import { Outlet, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Bell, Search, Menu, Shield, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabaseAuth } from '../lib/supabaseAuth';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { supabaseWorkerRequest } from '../lib/supabaseWorkerApi';
import Sidebar from './Sidebar';
import CenpayaMainNavigation from './CenpayaMainNavigation';
import { useSound } from '../contexts/sound';
import { NotificationToast, type AppNotificationToastData } from './NotificationToast';
import { supabase } from '../lib/supabase';
import { useMessageAlerts } from '../hooks/useMessageAlerts';

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { play, enabled } = useSound();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [notificationToast, setNotificationToast] = useState<AppNotificationToastData | null>(null);
  const [staffRole, setStaffRole] = useState<string | null>(null);
  const [staffBadge, setStaffBadge] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const { unread } = useMessageAlerts(userId);

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const interactive = target?.closest('button, a, [role="button"], input[type="checkbox"], input[type="radio"]');
      if (!interactive || (interactive as HTMLButtonElement).disabled || interactive.hasAttribute('data-silent') || interactive.closest('[data-silent]')) return;
      play('tap');
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [enabled, play]);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let notificationChannel: ReturnType<typeof supabase.channel> | null = null;
    const init = async () => {
      let session = null;
      try {
        const { data, error } = await supabaseAuth.auth.getSession();
        if (error) throw error;
        session = data.session;
      } catch (error) { console.error('[CenPaya] Supabase session check failed:', error); }
      if (!session || !active) {
        if (active) { setAuthenticated(false); setAuthLoading(false); }
        return;
      }
      setAuthenticated(true);
      setAuthLoading(false);
      setUserId(session.user.id);
      try {
        const result = await supabaseApiRequest<{ user: any }>('/api/me');
        const user = result.user;
        if (user && active) {
          let role = user.role || '';
          if (role === 'user') {
            try {
              const workspace = await supabaseApiRequest<{ data: { role: string } }>('/api/staff/profile');
              if (workspace.data?.role === 'staff_member') role = 'staff_member';
            } catch { /* optional staff workspace */ }
          }
          if (['support_agent', 'staff_member', 'super_admin', 'owner'].includes(role)) {
            setStaffRole(role);
            if (role !== 'staff_member') {
              const [tickets, reports] = await Promise.all([
                supabaseWorkerRequest<{ data: any[] }>('/api/admin/staff/tickets?scope=mine').catch(() => ({ data: [] })),
                supabaseWorkerRequest<{ data: any[] }>('/api/admin/reports?status=open&limit=100').catch(() => ({ data: [] })),
              ]);
              if (active) setStaffBadge((tickets.data || []).reduce((sum: number, t: any) => sum + (t.unread || 0), 0) + (reports.data || []).length);
            }
          }
        }
      } catch { /* Supabase remains account authority */ }
      const refreshNotifications = async () => {
        try {
          const result = await supabaseApiRequest<{ unread_count?: number }>('/api/notifications?limit=1');
          if (active) setUnreadNotifs(Math.max(0, Number(result.unread_count || 0)));
        } catch { /* preserve last count */ }
      };
      await refreshNotifications();
      notificationChannel = supabase.channel(`cenpaya-notifications-${session.user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${session.user.id}` }, payload => {
          if (!active) return;
          const row = payload.new as { id?: string; title?: string; body?: string | null; link_url?: string | null };
          if (row.id && row.title) {
            setUnreadNotifs(previous => previous + 1);
            play('notification_received');
            setNotificationToast({ id: row.id, title: row.title, body: row.body, link_url: row.link_url });
          } else void refreshNotifications();
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${session.user.id}` }, () => { void refreshNotifications(); })
        .subscribe();
      timer = window.setInterval(() => { void refreshNotifications(); }, 30000);
    };
    void init();
    const { data: { subscription } } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthenticated(!!session);
      setUserId(session?.user.id || null);
    });
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
      if (notificationChannel) void supabase.removeChannel(notificationChannel);
      subscription.unsubscribe();
    };
  }, [play]);

  useEffect(() => {
    document.title = unreadNotifs > 0 ? `(${unreadNotifs}) CenPaya` : 'CenPaya';
    const nav = navigator as Navigator & { setAppBadge?: (count: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    void (unreadNotifs > 0 ? nav.setAppBadge?.(unreadNotifs) : nav.clearAppBadge?.());
  }, [unreadNotifs]);

  if (authLoading) return <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">Checking your session...</div>;
  if (!authenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  const goToPanel = () => {
    if (staffRole === 'owner' || staffRole === 'super_admin') navigate('/admin');
    else if (staffRole === 'support_agent' || staffRole === 'staff_member') navigate('/staff');
  };

  return <div className="h-[100dvh] bg-offwhite dark:bg-darkbg flex flex-col overflow-hidden">
    <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    <NotificationToast notification={notificationToast} onOpen={async item => {
      try { await supabaseApiRequest(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'POST' }); } catch { /* navigation still works */ }
      setNotificationToast(null);
      navigate(item.link_url?.startsWith('/') && !item.link_url.startsWith('//') ? item.link_url : '/notifications');
    }} onDismiss={() => setNotificationToast(null)} />
    <header className="bg-gradient-to-r from-[#14a465] to-[#0a3d2b] text-white px-4 pt-3 pb-3 flex justify-between items-center shrink-0 z-50 shadow-lg">
      <div className="flex items-center gap-3 min-w-0">
        <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation" className="p-1 rounded-xl"><Menu size={23}/></button>
        <div className="flex items-center gap-2"><span className="w-9 h-9 rounded-full flex items-center justify-center bg-gradient-to-br from-[#35d5c4] via-[#477cff] to-[#9c55ef] text-[23px] font-black">C</span><div><h1 className="text-[20px] font-extrabold">CenPaya</h1><p className="text-[9px] tracking-widest uppercase text-emerald-100">Buy · Sell · Connect · Grow</p></div></div>
      </div>
      <div className="flex items-center gap-3">
        {staffRole && <button type="button" onClick={goToPanel} aria-label="Admin or staff panel" className="relative p-2"><Shield size={20}/>{staffBadge > 0 && <span className="absolute -top-1 -right-1 bg-rose-500 rounded-full text-[9px] px-1">{staffBadge > 9 ? '9+' : staffBadge}</span>}</button>}
        <button type="button" onClick={() => navigate('/notifications')} aria-label="Notifications" className="relative p-2"><Bell size={20}/>{unreadNotifs > 0 && <span className="absolute -top-1 -right-1 bg-rose-500 rounded-full text-[9px] px-1">{unreadNotifs > 99 ? '99+' : unreadNotifs}</span>}</button>
        <button type="button" onClick={() => navigate('/profile')} aria-label="Profile" className="p-2"><User size={20}/></button>
      </div>
    </header>
    {location.pathname === '/home' && <div className="px-4 pb-3 shrink-0"><button type="button" onClick={() => navigate('/search?context=home')} className="w-full flex items-center gap-2 px-4 py-3 bg-white dark:bg-darkcard rounded-pill text-[13px] text-gray-600 dark:text-gray-300 text-left shadow-soft"><Search size={16}/><span>Search people, products, posts...</span></button></div>}
    <main className="flex-1 overflow-y-auto px-2 pb-24"><Outlet /></main>
    <CenpayaMainNavigation unreadMessages={unread} />
  </div>;
}
