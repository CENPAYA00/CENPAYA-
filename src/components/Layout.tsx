import { Outlet, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Store, Briefcase, ShoppingBag, MessageCircle, User, Bell, Search, Menu, Shield, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabaseAuth } from '../lib/supabaseAuth';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { supabaseWorkerRequest } from '../lib/supabaseWorkerApi';
import Sidebar from './Sidebar';
import { useSound } from '../contexts/sound';
import { NotificationToast, type AppNotificationToastData } from './NotificationToast';
import { supabase } from '../lib/supabase';
import { useMessageAlerts } from '../hooks/useMessageAlerts';

function isCommerceToast(row: { category?: string | null; notification_type?: string | null; entity_type?: string | null; link_url?: string | null }): boolean {
  const category = (row.category || '').toLowerCase();
  const type = (row.notification_type || '').toLowerCase();
  if (['social', 'comments', 'followers', 'friends', 'mentions'].includes(category)) return false;
  if (['post_like', 'post_comment', 'new_follower', 'follow', 'mention', 'comment', 'like'].includes(type)) return false;
  if (row.entity_type === 'post') return false;
  return !/^\/(?:post|reels|follow)(?:\/|\?|$)/.test(row.link_url || '');
}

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

  const showMainSearch = location.pathname === '/market';
  const { unread } = useMessageAlerts(userId);

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      const interactive = target.closest('button, a, [role="button"], input[type="checkbox"], input[type="radio"]');
      if (!interactive) return;
      if ((interactive as HTMLButtonElement).disabled) return;
      if (interactive.hasAttribute('data-silent') || interactive.closest('[data-silent]')) return;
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
      // 1. Check Supabase session first (this is the main auth now)
      let session = null;
      try {
        const { data, error } = await supabaseAuth.auth.getSession();
        if (error) throw error;
        session = data.session;
      } catch (error) {
        console.error('[CenPaya] Supabase session check failed:', error);
      }

      if (!session || !active) {
        if (active) {
          setAuthenticated(false);
          setAuthLoading(false);
        }
        return;
      }

      setAuthenticated(true);
      setAuthLoading(false);
      setUserId(session.user.id);

      // 2. Optional: load the current Supabase profile and role (won't block login if it fails)
      try {
        const result = await supabaseApiRequest<{ user: any }>('/api/me');
        const user = result.user;
        if (user && active) {
          let role = ['super_admin', 'owner'].includes(String(user.role || '').toLowerCase()) ? 'super_admin' : '';
          // The authenticated profile is authoritative for the Super Admin role.
          // Appointed team roles must come from the active workspace appointment,
          // not from a stale client-side role or a locally cached value.
          if (role !== 'super_admin') {
            try {
              const workspace = await supabaseApiRequest<{ data: { ok?: boolean; role?: string } }>('/api/team/workspace/profile');
              if (workspace.data?.ok && workspace.data.role) role = workspace.data.role;
            } catch {
              // Do not infer panel access from a legacy profile endpoint.
              // The active team workspace appointment is the source of truth.
            }
          }
          if (['support_agent', 'staff_member', 'vice_admin', 'super_admin'].includes(role)) {
            setStaffRole(role);
            if (role !== 'staff_member') {
              const [ticketsRes, reportsRes] = await Promise.all([
                supabaseWorkerRequest<{ data: any[] }>('/api/admin/staff/tickets?scope=mine').catch(() => ({ data: [] })),
                supabaseWorkerRequest<{ data: any[] }>('/api/admin/reports?status=open&limit=100').catch(() => ({ data: [] })),
              ]);
              const ticketCount = (ticketsRes.data || []).reduce((sum: number, ticket: any) => sum + (ticket.unread || 0), 0);
              const reportCount = (reportsRes.data || []).length;
              if (active) setStaffBadge(ticketCount + reportCount);
            }
          }
        }
      } catch {
        // Supabase remains the sole account and profile authority
      }

      // One app-wide notification center. Realtime provides instant updates; polling is the recovery path.
      const refreshNotifications = async () => {
        try {
          const result = await supabaseApiRequest<{ unread_count?: number }>('/api/notifications?limit=1');
          if (!active) return;
          setUnreadNotifs(Math.max(0, Number(result.unread_count || 0)));
        } catch { /* keep the last known count during temporary network interruptions */ }
      };

      await refreshNotifications();
      notificationChannel = supabase
        .channel(`cenpaya-notifications-${session.user.id}`)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'notifications',
          filter: `recipient_id=eq.${session.user.id}`,
        }, (payload) => {
          if (!active) return;
          const row = payload.new as { id?: string; title?: string; body?: string | null; link_url?: string | null; category?: string | null; notification_type?: string | null; entity_type?: string | null };
          if (row.id && row.title && isCommerceToast(row)) {
            setUnreadNotifs(previous => previous + 1);
            play('notification_received');
            setNotificationToast({ id: row.id, title: row.title, body: row.body, link_url: row.link_url });
          } else {
            void refreshNotifications();
          }
        })
        .on('postgres_changes', {
          event: 'UPDATE', schema: 'public', table: 'notifications',
          filter: `recipient_id=eq.${session.user.id}`,
        }, () => { void refreshNotifications(); })
        .subscribe();
      timer = window.setInterval(() => { void refreshNotifications(); }, 30000);
    };

    void init();

    // Listen for auth changes
    const { data: { subscription } } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session) {
        setAuthenticated(true);
        setUserId(session.user.id);
      } else {
        setAuthenticated(false);
        setUserId(null);
      }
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

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">Checking your session...</div>;
  }
  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const goToPanel = () => {
    if (staffRole === 'super_admin') navigate('/admin');
    else if (staffRole === 'vice_admin') navigate('/vice-admin');
    else if (staffRole === 'support_agent' || staffRole === 'staff_member') navigate('/staff');
  };

  return (
    <div className="h-[100dvh] bg-offwhite dark:bg-darkbg flex flex-col overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <NotificationToast notification={notificationToast} onOpen={async (item) => {
        try { await supabaseApiRequest(`/api/notifications/${encodeURIComponent(item.id)}/read`, { method: 'POST' }); } catch { /* navigation still works */ }
        setNotificationToast(null);
        const path = item.link_url && item.link_url.startsWith('/') && !item.link_url.startsWith('//') ? item.link_url : '/notifications';
        navigate(path);
      }} onDismiss={() => setNotificationToast(null)} />

      <header className="bg-gradient-to-r from-[#14a465] to-[#0a3d2b] text-white px-4 pt-3 pb-3 flex justify-between items-center shrink-0 z-50 shadow-[0_8px_28px_rgba(10,61,43,0.18)]">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => setSidebarOpen(true)} aria-label="Open navigation" className="text-white/90 hover:text-white p-1 rounded-xl">
            <Menu size={23} />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-full flex items-center justify-center bg-gradient-to-br from-[#35d5c4] via-[#477cff] to-[#9c55ef] text-white text-[23px] font-black shadow-[0_4px_14px_rgba(71,124,255,0.35)]">C</span>
            <div className="min-w-0 leading-tight">
              <h1 className="text-[20px] font-extrabold tracking-tight text-white">CenPaya</h1>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {staffRole && (
            <button
              onClick={goToPanel}
              aria-label={staffRole === 'super_admin' ? 'Switch to Super Admin panel' : staffRole === 'vice_admin' ? 'Switch to vice admin panel' : staffRole === 'support_agent' ? 'Switch to support panel' : 'Switch to staff panel'}
              title={staffRole === 'super_admin' ? 'Open Super Admin panel' : staffRole === 'vice_admin' ? 'Open vice admin panel' : staffRole === 'support_agent' ? 'Open support panel' : 'Open staff panel'}
              className="text-white relative px-3 py-2 rounded-xl hover:bg-white/10 border border-white/35 flex items-center gap-1.5"
            >
              <Shield size={18} />
              <span className="text-[11px] font-bold">Switch</span>
              {staffBadge > 0 && <span className="absolute -top-0.5 -right-0.5 bg-rose-500 text-white text-[9px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center">{staffBadge > 9 ? '9+' : staffBadge}</span>}
            </button>
          )}
          <button onClick={() => navigate('/notifications')} aria-label="Notifications" className="text-white/90 relative p-2 rounded-xl hover:bg-white/10">
            <Bell size={20} />
            {unreadNotifs > 0 && <span className="absolute -top-0.5 -right-0.5 bg-rose-500 text-white text-[9px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center">{unreadNotifs > 99 ? '99+' : unreadNotifs}</span>}
          </button>
          <button onClick={() => navigate('/profile')} aria-label="Profile" className="text-white/90 p-2 rounded-xl hover:bg-white/10"><User size={20} /></button>
        </div>
      </header>

      {showMainSearch && (
        <div className="px-4 pb-3 shrink-0">
          <button
            onClick={() => navigate('/search?context=market')}
            className="w-full flex items-center gap-2 px-4 py-3 bg-white dark:bg-darkcard rounded-pill text-[13px] text-gray-600 dark:text-gray-300 text-left shadow-soft border border-gray-100 dark:border-darkline"
          >
            <Search size={16} className="text-gray-500 dark:text-gray-400" />
            <span className="flex-1">Search products and services...</span>
          </button>
        </div>
      )}

      <main className="flex-1 overflow-y-auto px-2 pb-24">
        <Outlet />
      </main>

      <nav aria-label="Main navigation" className="fixed bottom-3 left-3 right-3 bg-white/95 dark:bg-[#111d32]/95 backdrop-blur-xl border border-[#e3eaf5] dark:border-[#263955] rounded-[24px] flex justify-around items-center py-2 px-1 z-50 shadow-[0_12px_34px_rgba(8,20,38,0.16)]">
        <NavItem to="/market" icon={<Store size={20} />} label="Market" />
        <NavItem to="/services" icon={<Briefcase size={20} />} label="Freelance" />
        <NavItem to="/wallet" icon={<Wallet size={20} />} label="Wallet" />
        <NavItem to="/chat" icon={<MessageCircle size={20} />} label="Chat" badge={unread} />
        <NavItem to="/profile" icon={<User size={20} />} label="Profile" />
      </nav>
    </div>
  );
}

function NavItem({ to, icon, label, badge = 0 }: { to: string; icon: React.ReactNode; label: string; badge?: number }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center w-14 h-12 rounded-lg transition-colors relative ${
          isActive ? 'text-[#12935a] dark:text-[#72d5a5]' : 'text-[#64756d] dark:text-[#9aa9c1]'
        }`
      }
    >
      <div className="relative">
        {icon}
        {badge > 0 && (
          <span className="absolute -top-1.5 -right-2 bg-danger text-white text-[9px] font-bold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </div>
      <span className="text-[9px] mt-1 font-semibold">{label}</span>
    </NavLink>
  );
}
