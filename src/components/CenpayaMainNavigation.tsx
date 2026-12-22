import { NavLink } from 'react-router-dom';
import { Store, BriefcaseBusiness, ClipboardList, Wallet, User } from 'lucide-react';

/** Commerce launch navigation. Messaging lives in the global header. */
export default function CenpayaMainNavigation({ unreadMessages: _unreadMessages = 0 }: { unreadMessages?: number }) {
  const destinations = [
    { to: '/market', label: 'Marketplace', icon: Store },
    { to: '/services', label: 'Freelance', icon: BriefcaseBusiness },
    { to: '/my-orders', label: 'Orders', icon: ClipboardList },
    { to: '/wallet', label: 'Wallet', icon: Wallet },
    { to: '/profile', label: 'Profile', icon: User },
  ];
  return <nav aria-label="Main navigation" className="fixed bottom-3 left-3 right-3 z-50 flex justify-around rounded-3xl border border-gray-200 bg-white/95 px-1 py-2 shadow-lg dark:border-gray-700 dark:bg-[#111d32]/95">
    {destinations.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold focus-visible:outline focus-visible:outline-2 ${isActive ? 'text-[#12935a] dark:text-[#72d5a5]' : 'text-gray-600 dark:text-gray-300'}`}>
      <Icon size={20} aria-hidden="true" />
      <span className="truncate max-w-full">{label}</span>
    </NavLink>)}
  </nav>;
}
