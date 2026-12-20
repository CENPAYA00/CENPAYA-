import { NavLink } from 'react-router-dom';
import { Home, Film, Store, MessageCircle, User } from 'lucide-react';

/** Five primary destinations; creation and promotion are contextual actions. */
export default function CenpayaMainNavigation({ unreadMessages = 0 }: { unreadMessages?: number }) {
  const destinations = [
    { to: '/home', label: 'Home', icon: Home },
    { to: '/reels', label: 'Reels', icon: Film },
    { to: '/market', label: 'Market', icon: Store },
    { to: '/chat', label: 'Chat', icon: MessageCircle },
    { to: '/profile', label: 'Profile', icon: User },
  ];
  return <nav aria-label="Main navigation" className="fixed bottom-3 left-3 right-3 z-50 flex justify-around rounded-3xl border border-gray-200 bg-white/95 px-1 py-2 shadow-lg dark:border-gray-700 dark:bg-[#111d32]/95">
    {destinations.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className={({ isActive }) => `relative flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold focus-visible:outline focus-visible:outline-2 ${isActive ? 'text-[#12935a] dark:text-[#72d5a5]' : 'text-gray-600 dark:text-gray-300'}`}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      {label === 'Chat' && unreadMessages > 0 && <span aria-label={`${unreadMessages} unread messages`} className="absolute right-0 top-0 rounded-full bg-red-600 px-1 text-[9px] text-white">{unreadMessages > 9 ? '9+' : unreadMessages}</span>}
    </NavLink>)}
  </nav>;
}
