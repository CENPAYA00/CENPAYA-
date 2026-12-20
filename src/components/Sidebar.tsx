import { useNavigate, useLocation } from 'react-router-dom';
import { getMyWallet } from '../lib/walletBalance';
import { useEffect, useState, useRef } from 'react';
import { X, User, Wallet, Store, ShoppingBag, Sparkles, Users, Bot, Video, Bookmark, Settings, Shield, ChevronRight, MessageCircle, HeadphonesIcon, Globe, Link2, Crown, FileText, Briefcase, Zap, Ticket, PenSquare, PackagePlus } from 'lucide-react';
import { supabaseGetCurrentUser, supabaseApiRequest } from '../lib/supabaseApi';

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [username, setUsername] = useState('');
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: 0, dx: 0, on: false });

  useEffect(() => {
    const load = async () => {
      try {
        const { user } = await supabaseGetCurrentUser();
        setUsername(user.username || user.display_name || 'User');
        setIsSubscribed(user.is_premium === true);
        try { const wallet = await getMyWallet(); setWalletBalance(wallet?.available_funds ?? null); }
        catch (error) { console.error('Wallet load error', error); }
        try { const ref = await supabaseApiRequest<{ data: { referral_code: string } }>('/api/v1/referrals'); setReferralCode(ref.data?.referral_code); }
        catch (error) { console.error('Referral load error', error); }
      } catch (error) { console.error('Sidebar user load error', error); setUsername('User'); }
    };
    if (open) void load();
    document.body.style.overflow = open ? 'hidden' : 'auto';
    return () => { document.body.style.overflow = 'auto'; };
  }, [location.pathname, open]);

  const go = (path: string) => { onClose(); navigate(path); };
  const handleTouchStart = (event: React.TouchEvent) => { drag.current = { x: event.touches[0].clientX, dx: 0, on: true }; };
  const handleTouchMove = (event: React.TouchEvent) => {
    if (!drag.current.on || !panelRef.current) return;
    const dx = Math.min(0, event.touches[0].clientX - drag.current.x);
    drag.current.dx = dx;
    if (dx < -6) { panelRef.current.style.transition = 'none'; panelRef.current.style.transform = `translateX(${dx}px)`; }
  };
  const handleTouchEnd = () => {
    if (!panelRef.current) return;
    panelRef.current.style.transition = '';
    panelRef.current.style.transform = '';
    if (drag.current.dx < -80) onClose();
    drag.current.on = false;
  };

  return <>
    <div className={`fixed inset-0 z-[100] bg-brand-deeper/45 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} onClick={onClose}/>
    <aside ref={panelRef} aria-label="Sidebar navigation" className={`fixed top-0 bottom-0 left-0 z-[101] w-[86vw] max-w-[360px] bg-[#eef2f0] dark:bg-[#0d1511] flex flex-col shadow-2xl transition-transform duration-300 ${open ? 'translate-x-0' : '-translate-x-[102%]'}`} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
      <header className="relative flex-none px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-4 bg-gradient-to-br from-[#14a465] to-[#0a3d2b] text-white rounded-br-[20px]">
        <button type="button" onClick={onClose} aria-label="Close sidebar" className="absolute top-4 right-3 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><X size={16}/></button>
        <div className="flex items-center gap-3 pr-10"><div className="w-12 h-12 rounded-full bg-white/20 border-2 border-white/70 flex items-center justify-center text-xl font-bold">{username[0]?.toUpperCase() || 'U'}</div><div className="min-w-0"><p className="text-base font-bold truncate">@{username}</p><span className="inline-flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full text-[10px] font-bold">{isSubscribed ? <><Crown size={10}/> PREMIUM</> : 'FREE MEMBER'}</span></div></div>
        <div className="flex gap-2 mt-3"><button type="button" onClick={() => go('/wallet')} className="flex-1 bg-white/15 rounded-xl p-2 text-left"><span className="flex items-center gap-1 text-[10px]"><Wallet size={12}/> WALLET</span><span className="text-xs font-semibold">{walletBalance === null ? 'Unavailable' : `${walletBalance.toLocaleString()} XAF`}</span></button><button type="button" onClick={() => go('/referrals')} className="flex-1 bg-white/15 rounded-xl p-2 text-left"><span className="flex items-center gap-1 text-[10px]"><Link2 size={12}/> REFERRALS</span><span className="block text-xs font-semibold truncate">{referralCode || 'Invite & Earn'}</span></button></div>
        {!isSubscribed && <button type="button" onClick={() => go('/subscribe')} className="w-full mt-2 bg-white text-[#12935a] rounded-xl p-2 text-xs font-bold flex items-center justify-center gap-2"><Sparkles size={14}/> Upgrade to Premium</button>}
      </header>
      <nav className="flex-1 overflow-y-auto px-4 py-2 pb-6">
        <div className="mt-2 bg-white dark:bg-[#17211c] rounded-2xl p-3"><p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-2 flex items-center gap-1"><Globe size={12}/> Supported Countries</p><div className="flex flex-wrap gap-1.5">{[{ code: 'CM', name: 'Cameroon' }, { code: 'GA', name: 'Gabon' }, { code: 'CG', name: 'Congo' }, { code: 'TD', name: 'Chad' }, { code: 'CF', name: 'CAR' }, { code: 'GQ', name: 'Eq. Guinea' }].map(c => <span key={c.code} className="bg-[#eaf6ef] dark:bg-[#26332c] text-[10px] text-[#12935a] px-2 py-1 rounded-md">{c.name}</span>)}</div></div>
        <Section label="Discover"><Item icon={<Store size={18}/>} label="Marketplace" onClick={() => go('/market')}/><Item icon={<Briefcase size={18}/>} label="Freelance Services" onClick={() => go('/services')}/><Item icon={<Video size={18}/>} label="Reels" onClick={() => go('/reels')}/></Section>
        <Section label="Create & Manage"><Item icon={<PenSquare size={18}/>} label="Create Post" onClick={() => go('/create-post')}/><Item icon={<PackagePlus size={18}/>} label="Add Product" onClick={() => go('/create-listing')}/><Item icon={<Briefcase size={18}/>} label="Offer Service" onClick={() => go('/create-service')}/><Item icon={<Zap size={18}/>} label="My Promotions" onClick={() => go('/boosted')}/><Item icon={<Store size={18}/>} label="My Listings" onClick={() => go('/my-listings')}/><Item icon={<ShoppingBag size={18}/>} label="Orders" onClick={() => go('/my-orders')}/></Section>
        <Section label="Account"><Item icon={<User size={18}/>} label="Profile" onClick={() => go('/profile')}/><Item icon={<Wallet size={18}/>} label="Wallet" onClick={() => go('/wallet')}/><Item icon={<Users size={18}/>} label="Follow" onClick={() => go('/follow')}/><Item icon={<Bookmark size={18}/>} label="Saved" onClick={() => go('/saved')}/><Item icon={<Ticket size={18}/>} label="Coupons" onClick={() => go('/coupons')}/></Section>
        <Section label="Assistance"><Item icon={<Bot size={18}/>} label="CenPaya Assistant" onClick={() => go('/ai-assistant')}/><Item icon={<HeadphonesIcon size={18}/>} label="Contact Support Agents" onClick={() => go('/contact-support')}/><Item icon={<MessageCircle size={18}/>} label="Contact Admin" onClick={() => go('/contact-admin')}/><Item icon={<Settings size={18}/>} label="Support Hub" onClick={() => go('/support')}/></Section>
        <Section label="Settings & Legal"><Item icon={<Settings size={18}/>} label="Settings" onClick={() => go('/settings')}/><Item icon={<FileText size={18}/>} label="Terms of Service" onClick={() => go('/legal/terms-of-service')}/><Item icon={<FileText size={18}/>} label="Privacy Policy" onClick={() => go('/legal/privacy-policy')}/><Item icon={<Shield size={18}/>} label="Security Policy" onClick={() => go('/legal/security-patch-policy')}/><Item icon={<FileText size={18}/>} label="Refund Policy" onClick={() => go('/legal/refund-policy')}/><Item icon={<FileText size={18}/>} label="Subscription Terms" onClick={() => go('/legal/subscription-terms')}/></Section>
      </nav>
    </aside>
  </>;
}

function Section({ label, children }: { label: string; children: React.ReactNode }) { return <section className="mt-4"><h2 className="text-[11px] font-bold tracking-widest text-gray-500 ml-1.5 mb-2 uppercase">{label}</h2><div className="bg-white dark:bg-[#17211c] rounded-2xl overflow-hidden flex flex-col">{children}</div></section>; }
function Item({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) { return <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-3.5 min-h-[54px] border-b border-[#edf1ef] dark:border-[#26332c] last:border-0 text-left"><span className="flex items-center justify-center shrink-0 w-9 h-9 rounded-xl bg-[#eaf6ef] dark:bg-[#26332c] text-[#12935a]">{icon}</span><span className="flex-1 text-sm font-semibold text-[#12261c] dark:text-[#e8f0ec]">{label}</span><ChevronRight size={16} className="text-gray-400"/></button>; }
