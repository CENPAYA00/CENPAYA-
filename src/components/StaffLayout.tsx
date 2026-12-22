import { Outlet, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Home, Inbox, Flag, LogOut, Users, MessageCircle, AlertTriangle, LayoutDashboard } from 'lucide-react';
import { supabaseGetCurrentUser, supabaseLogout, supabaseApiRequest } from '../lib/supabaseApi';
import { supabaseWorkerRequest } from '../lib/supabaseWorkerApi';

export default function StaffLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [workspaceRole, setWorkspaceRole] = useState('');
  const [workspacePermissions, setWorkspacePermissions] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      let user = null;
      try {
        ({ user } = await supabaseGetCurrentUser());
      } catch {
        if (!cancelled) navigate('/');
        return;
      }
      if (cancelled) return;
      if (!user) { navigate('/'); return; }

      let role = '';
      let allowed = false;
      try {
        const teamProfile = await supabaseApiRequest<{ data: { ok?: boolean; role?: string; permissions?: string[] } }>('/api/team/workspace/profile');
        if (teamProfile.data?.ok && teamProfile.data.role) {
          role = teamProfile.data.role;
          allowed = true;
          setWorkspacePermissions(teamProfile.data.permissions || []);
        }
      } catch { /* Older team appointments may still be served by the existing team service. */ }
      if (!allowed) {
        try {
          const appointment = await supabaseWorkerRequest<{ data: { ok?: boolean; role?: string; permissions?: string[] } }>(
            '/api/v1/admin/rpc/staff_my_profile',
            { method: 'POST', body: JSON.stringify({ args: {} }) },
          );
          if (appointment.data?.ok && appointment.data.role) {
            role = appointment.data.role;
            allowed = true;
            setWorkspacePermissions(appointment.data.permissions || []);
          }
        } catch { /* No staff profile was returned by the admin service. */ }
      }
      if (!allowed && ['super_admin'].includes(user.role)) {
        role = user.role;
        allowed = true;
      }
      if (!allowed) {
        alert('Access denied. No active staff appointment was found.');
        navigate('/home');
        return;
      }
      setWorkspaceRole(role);
      setAuthorized(true);
      setChecking(false);
    };
    check();
    return () => { cancelled = true; };
  }, [navigate]);

  const handleLogout = async () => {
    await supabaseLogout();
    navigate('/');
  };

  const tabs = workspaceRole === 'super_admin'
    ? [{ path: '/staff/team', icon: <MessageCircle size={15} />, label: 'Team Chat' }]
    : workspaceRole === 'staff_member'
    ? [{ path: '/staff', icon: <Inbox size={15} />, label: 'My Tasks' }, { path: '/staff/team', icon: <MessageCircle size={15} />, label: 'Team Chat' }]
    : workspaceRole === 'vice_admin'
      ? [
          { path: '/vice-admin', icon: <LayoutDashboard size={15} />, label: 'Overview' },
          ...(workspacePermissions.includes('can_manage_tasks') ? [{ path: '/staff/tasks', icon: <Flag size={15} />, label: 'Team Tasks' }] : []),
          { path: '/staff/team', icon: <MessageCircle size={15} />, label: 'Team Chat' },
          ...(workspacePermissions.includes('can_review_reports') ? [{ path: '/staff/reports', icon: <AlertTriangle size={15} />, label: 'Reports' }] : []),
          ...(['can_manage_staff','can_manage_support_agents'].some(p => workspacePermissions.includes(p)) ? [{ path: '/staff/management', icon: <Users size={15} />, label: 'Team Management' }] : []),
        ]
      : workspaceRole === 'support_agent'
        ? [
            { path: '/staff', icon: <Inbox size={15} />, label: 'Tickets' },
            ...(workspacePermissions.includes('can_supervise_staff') ? [{ path: '/staff/tasks', icon: <Flag size={15} />, label: 'Staff Tasks' }] : []),
            { path: '/staff/team', icon: <MessageCircle size={15} />, label: 'Team Chat' },
            ...(workspacePermissions.includes('can_review_reports') ? [{ path: '/staff/reports', icon: <AlertTriangle size={15} />, label: 'Reports' }] : []),
          ]
        : [
            { path: '/staff', icon: <Inbox size={15} />, label: 'Tickets' },
            { path: '/vice-admin', icon: <LayoutDashboard size={15} />, label: 'Overview' },
            { path: '/staff/tasks', icon: <Flag size={15} />, label: 'Team Tasks' },
            { path: '/staff/team', icon: <MessageCircle size={15} />, label: 'Team Chat' },
          ];

  const visibleTabs = tabs;

  // Route-level checks mirror the navigation permissions. Hiding a tab alone
  // is not access control; direct URL navigation must be denied as well.
  const pathname = location.pathname;
  const isTicketThread = /^\\/staff\\/tickets\\/[0-9a-f-]{36}$/i.test(pathname);
  const canOpenPath = workspaceRole === 'super_admin'
    ? pathname === '/staff/team'
    : workspaceRole === 'vice_admin'
      ? pathname === '/vice-admin' ||
        pathname === '/staff/team' ||
        (pathname === '/staff/tasks' && workspacePermissions.includes('can_manage_tasks')) ||
        (pathname === '/staff/management' && ['can_manage_staff', 'can_manage_support_agents'].some(p => workspacePermissions.includes(p))) ||
        (pathname === '/staff/reports' && workspacePermissions.includes('can_review_reports'))
      : workspaceRole === 'support_agent'
        ? pathname === '/staff' ||
          pathname === '/staff/team' ||
          (pathname === '/staff/tasks' && workspacePermissions.includes('can_supervise_staff')) ||
          (pathname === '/staff/reports' && workspacePermissions.includes('can_review_reports')) ||
          (isTicketThread && workspacePermissions.includes('can_manage_tickets'))
        : workspaceRole === 'staff_member'
          ? pathname === '/staff' || pathname === '/staff/team'
          : false;

  // Hide navigation is not a security boundary: enforce the same role/permission
  // policy for direct URLs before rendering any staff workspace route.
  const path = location.pathname;
  const isSuperAdmin = workspaceRole === 'super_admin';
  const isViceAdmin = workspaceRole === 'vice_admin';
  const isSupportAgent = workspaceRole === 'support_agent';
  const isStaffMember = workspaceRole === 'staff_member';
  const canManageTeam = workspacePermissions.some(p => ['can_manage_staff','can_manage_support_agents','can_manage_departments'].includes(p));
  const routeAllowed =
    path === '/staff/team' ? true :
    path === '/vice-admin' ? (isSuperAdmin || isViceAdmin) :
    path === '/staff/tasks' ? (isSuperAdmin || (isViceAdmin && workspacePermissions.includes('can_manage_tasks')) || (isSupportAgent && workspacePermissions.includes('can_supervise_staff'))) :
    path === '/staff/management' ? (isSuperAdmin || (isViceAdmin && canManageTeam) || (isSupportAgent && canManageTeam)) :
    path === '/staff/reports' ? isSuperAdmin :
    path.startsWith('/staff/tickets/') ? (isSuperAdmin || isSupportAgent) :
    path === '/staff' ? (isSuperAdmin || isSupportAgent || isStaffMember) :
    false;

  if (checking) {
    return (
      <div className="min-h-screen bg-offwhite dark:bg-darkbg flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authorized) return null;

  if (!canOpenPath) {
    return (
      <div className="min-h-screen bg-offwhite dark:bg-darkbg flex items-center justify-center px-5">
        <div className="max-w-sm rounded-2xl bg-white dark:bg-darkcard p-5 text-center shadow-sm">
          <h2 className="text-base font-bold text-navy dark:text-white">This panel section is not assigned to your role</h2>
          <p className="text-xs text-gray-500 mt-2">Your active appointment does not include access to this section.</p>
          <button onClick={() => navigate('/home')} className="mt-4 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">Back to app</button>
        </div>
      </div>
    );
  }
  if (!routeAllowed) return <Navigate to={isViceAdmin ? '/vice-admin' : '/staff'} replace />;

  return (
    <div className="min-h-screen bg-offwhite dark:bg-darkbg">
      <header className="bg-gradient-to-r from-brand to-brand-dark text-white px-3.5 py-2.5 flex justify-between items-center sticky top-0 z-50 shadow-md">
        <div>
          <h1 className="text-[14px] font-black tracking-tight">CenPaya</h1>
          <p className="text-[9px] text-accent-light font-bold tracking-widest">{workspaceRole === 'super_admin' ? 'ADMIN TEAM CHAT' : workspaceRole === 'support_agent' ? 'SUPPORT AGENT' : workspaceRole === 'vice_admin' ? 'VICE ADMIN' : 'STAFF MEMBER'}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/home')}
            className="text-white bg-white/15 rounded-full px-2.5 py-1 flex items-center gap-1 text-[10px] font-bold"
          >
            <Home size={14} /> Back to app
          </button>
          <button
            onClick={handleLogout}
            className="text-white text-[10px] font-bold flex items-center gap-1"
          >
            <LogOut size={13} /> Logout
          </button>
        </div>
      </header>

      <nav className="bg-white dark:bg-darkcard border-b border-gray-100 dark:border-darkline flex sticky top-[57px] z-40 shadow-sm">
        {visibleTabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === '/staff'}
            className={({ isActive }) =>
              `flex-1 flex items-center justify-center gap-1.5 py-3 text-[11px] font-bold border-b-2 transition-all ${
                isActive ? 'text-accent border-accent' : 'text-gray-500 border-transparent'
              }`
            }
          >
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <main className="px-3 py-3">
        <Outlet />
      </main>
    </div>
  );
            }
