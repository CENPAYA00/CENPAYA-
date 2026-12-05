import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Home, Store, MessageCircle, User, Plus, Bell, Search, Menu, Shield, Briefcase } from 'lucide-react';
import { useEffect, useState } from 'react';
import { d1Me, d1Request, exchangeSupabaseSession, setD1Token } from '../lib/d1Api';
import { supabase } from '../lib/supabase';
import { supabaseWorkerRequest } from '../lib/supabaseWorkerApi';
import Sidebar from './Sidebar';
import { useSound } from '../contexts/sound';
import { MessageToast } from './MessageToast';
import { useMessageAlerts } from '../hooks/useMessageAlerts';

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { play, enabled } = useSound();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [staffRole, setStaffRole] = useState<string | null>(null);
  const [staffBadge, setStaffBadge] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);

  const showMainSearch = location.pathname === '/home';
  const activeChatId = location.pathname.startsWith('/chat/') ? location.pathname.split('/')[2] : null;

  // USE MESSAGE ALERTS HOOK
  const { toast, dismiss, unread } = useMessageAlerts(userId, activeChatId, (cid) => navigate(`/chat/${cid}`));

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
    const init = async () => {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) {
        if (active) navigate('/login', { replace: true, state: { from: location.pathname } });
        return;
      }
      await exchangeSupabaseSession(sessionData.session.access_token);
      let user;
      try { ({ user } = await d1Me()); } catch { if (active) navigate('/login', { replace: true }); return; }
      if (!user || !active) return;
      setUserId(user.id);
      let role = '';
      try {
        const appointment = await supabaseWorkerRequest<{ data: any }>('/api/v1/admin/rpc/staff_my_profile', {
          method: 'POST', body: JSON.stringify({ args: {} }),
        });
        if (appointment.data?.ok && appointment.data.role) role = appointment.data.role;
      } catch { /* No active appointment: no team-panel shortcut. */ }
      if (['support_agent','vice_admin','super_admin','owner'].includes(role)) {
        setStaffRole(role);
        if (role === 'support_agent') {
          const ticketsRes = await supabaseWorkerRequest<{data:any}>('/api/v1/admin/rpc/staff_list_tickets', {
            method: 'POST', body: JSON.stringify({ args: { p_scope: 'mine' } }),
          }).catch(() => ({data:null}));
          const ticketCount = (ticketsRes.data?.tickets || []).reduce((sum: number, ticket: any) => sum + (Number(ticket.unread) || 0), 0);
          if (active) setStaffBadge(ticketCount);
        } else if (role === 'vice_admin') {
          const escalationRes = await supabaseWorkerRequest<{data:any}>('/api/v1/admin/rpc/team_list_escalations', {
            method: 'POST', body: JSON.stringify({ args: {} }),
          }).catch(() => ({data:null}));
          if (active) setStaffBadge((escalationRes.data?.escalations || []).filter((item:any) => ['open','in_progress'].includes(item.status)).length);
        } else {
          const reportsRes = await supabaseWorkerRequest<{ data: any[] }>('/api/admin/reports?status=open&limit=100').catch(() => ({ data: [] }));
          if (active) setStaffBadge((reportsRes.data || []).length);
        }
      }
      const refreshNotifications = async () => {
        try {
          const result = await d1Request<{ data: any[] }>('/api/notifications?limit=100');
          if (!active) return;
          const next = (result.data || []).filter((notification: any) => !notification.is_read).length;
          setUnreadNotifs(previous => {
            if (next > previous) play('notification_received');
            return next;
          });
        } catch { /* Retry on the next polling cycle. */ }
      };
      await refreshNotifications();
      timer = window.setInterval(() => { void refreshNotifications(); }, 15000);
    };
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { setD1Token(null); navigate('/login', { replace: true }); }
    });
    void init();
    return () => { active = false; if (timer) window.clearInterval(timer); authListener.subscription.unsubscribe(); };
  }, [play, navigate, location.pathname]);

  const goToPanel = () => {
    if (staffRole === 'owner' || staffRole === 'super_admin') navigate('/admin');
    else if (staffRole === 'vice_admin') navigate('/vice-admin');
    else if (staffRole === 'support_agent') navigate('/staff');
  };

  return (
    <div className="h-[100dvh] bg-offwhite dark:bg-darkbg flex flex-col overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      {/* IN-APP TOAST NOTIFICATION */}
      <MessageToast toast={toast} onOpen={(cid) => navigate(`/chat/${cid}`)} onDismiss={dismiss} />

      <header className="bg-transparent px-4 pt-4 pb-2 flex justify-between items-center shrink-0 z-50">
        <div className="flex items-center gap-3">
          <button onClick={() => setSidebarOpen(true)} className="text-gray-800 dark:text-gray-200 cursor-pointer">
            <Menu size={24} />
          </button>
          <h1 className="text-[22px] font-bold text-brand tracking-tight">CenPaya</h1>
        </div>
        
        <div className="flex items-center gap-4">
          {staffRole && (
            <button onClick={goToPanel} className="text-gray-800 dark:text-gray-200 relative cursor-pointer">
              <Shield size={22} />
              {staffBadge > 0 && (
                <span className="absolute -top-1 -right-1 bg-danger text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                  {staffBadge > 9 ? '9+' : staffBadge}
                </span>
              )}
            </button>
          )}

          <button onClick={() => navigate('/services')} className="text-gray-800 dark:text-gray-200 cursor-pointer">
            <Briefcase size={22} />
          </button>
          
          <button onClick={() => navigate('/notifications')} className="text-gray-800 dark:text-gray-200 relative cursor-pointer">
            <Bell size={22} />
            {unreadNotifs > 0 && (
              <span className="absolute -top-1 -right-1 bg-danger text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {unreadNotifs}
              </span>
            )}
          </button>

          <button onClick={() => navigate('/profile')} className="text-gray-800 dark:text-gray-200 cursor-pointer">
            <User size={22} />
          </button>
        </div>
      </header>

      {showMainSearch && (
        <div className="px-4 pb-3 shrink-0">
          <button
            onClick={() => navigate('/search?context=home')}
            className="w-full flex items-center gap-2 px-4 py-3 bg-white dark:bg-darkcard rounded-pill text-[13px] text-gray-600 dark:text-gray-300 text-left shadow-soft border border-gray-100 dark:border-darkline"
          >
            <Search size={16} className="text-gray-500 dark:text-gray-400" />
            <span className="flex-1">Search people, products, posts...</span>
          </button>
        </div>
      )}

      <main className="flex-1 overflow-y-auto px-2 pb-24">
        <Outlet />
      </main>

      <nav className="fixed bottom-4 left-4 right-4 bg-white dark:bg-darkcard border border-gray-100 dark:border-darkline rounded-pill flex justify-around items-center py-2 px-2 z-50 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
        <NavItem to="/home" icon={<Home size={20} />} label="Home" />
        <NavItem to="/market" icon={<Store size={20} />} label="Market" />
        
        <button onClick={() => navigate('/create-post')} className="flex items-center justify-center cursor-pointer">
          <div className="w-11 h-11 bg-brand-deeper dark:bg-brand rounded-full flex items-center justify-center shadow-glow -mt-1">
            <Plus size={24} className="text-white" strokeWidth={2.5} />
          </div>
        </button>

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
          isActive ? 'text-brand' : 'text-gray-600 dark:text-gray-400'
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
