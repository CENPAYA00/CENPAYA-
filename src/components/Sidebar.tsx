import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { X, Crown, Link2, Bot, Bookmark, Settings, HeadphonesIcon, ChevronRight } from 'lucide-react';
import { supabaseGetCurrentUser } from '../lib/supabaseApi';

const items = [
  { label: 'Subscription', path: '/subscribe', icon: Crown },
  { label: 'Referrals', path: '/referrals', icon: Link2 },
  { label: 'AI Assistant', path: '', icon: Bot, comingSoon: true },
  { label: 'Saved', path: '/saved', icon: Bookmark },
  { label: 'Settings', path: '/settings', icon: Settings },
  { label: 'Support', path: '/support', icon: HeadphonesIcon },
];
export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('User');
  useEffect(() => {
    if (!open) return;
    let active = true;
    void supabaseGetCurrentUser().then(({ user }) => {
      if (active) setUsername(user.username || user.display_name || 'User');
    }).catch(() => {});
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { active = false; document.body.style.overflow = previous; };
  }, [open]);
  const go = (path: string) => { onClose(); navigate(path); };
  return <>
    <div aria-hidden="true" className={`fixed inset-0 z-[100] bg-black/45 transition-opacity ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={onClose} />
    <aside aria-label="Sidebar navigation" aria-hidden={!open} className={`fixed inset-y-0 left-0 z-[101] flex w-[85vw] max-w-[340px] flex-col bg-[#eef2f0] dark:bg-[#0d1511] shadow-2xl transition-transform ${open ? 'translate-x-0' : '-translate-x-full pointer-events-none'}`}>
      <header className="flex items-center justify-between bg-[#0a7c50] p-5 text-white">
        <div><strong className="block text-lg">CenPaya</strong><span className="text-sm">@{username}</span></div>
        <button type="button" aria-label="Close sidebar" onClick={onClose} className="rounded-lg p-2 focus-visible:outline"><X /></button>
      </header>
      <nav className="flex-1 overflow-y-auto p-3">
        {items.map(({ label, path, icon: Icon, ...rest }) => {
          const disabled = 'comingSoon' in rest && rest.comingSoon;
          return <button key={label} type="button" disabled={disabled} onClick={() => go(path)} className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-xl bg-white p-3 text-left text-[#123626] disabled:opacity-50 dark:bg-[#17211c] dark:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-500">
            <Icon size={20} className="text-[#12935a]" /><span className="flex-1 font-semibold">{label}</span>{disabled ? <span className="text-xs">Coming soon</span> : <ChevronRight size={16} />}
          </button>;
        })}
      </nav>
    </aside>
  </>;
}
