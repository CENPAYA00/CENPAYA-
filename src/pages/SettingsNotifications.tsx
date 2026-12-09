import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { supabaseApiRequest, supabaseGetCurrentUser } from '../lib/supabaseApi';
import { enablePush } from '../lib/push';

const PREFS = [
  { key: 'push_enabled', label: 'Push notifications', sub: 'Alerts on this device and other registered devices' },
  { key: 'email_enabled', label: 'Email notifications', sub: 'Important updates sent to your email' },
  { key: 'sms_enabled', label: 'SMS notifications', sub: 'Critical updates sent by SMS when available' },
  { key: 'chat_notifications_enabled', label: 'Chat messages', sub: 'New direct and group chat messages' },
  { key: 'social_notifications_enabled', label: 'Social activity', sub: 'Reactions and shares on your content' },
  { key: 'comment_notifications_enabled', label: 'Comments and replies', sub: 'Comments and replies on your posts' },
  { key: 'follower_notifications_enabled', label: 'New followers', sub: 'When someone follows you' },
  { key: 'friend_notifications_enabled', label: 'Friend requests', sub: 'New requests and accepted requests' },
  { key: 'mention_notifications_enabled', label: 'Mentions', sub: 'When someone mentions you' },
  { key: 'order_notifications_enabled', label: 'Orders and escrow', sub: 'Purchases, order status and escrow updates' },
  { key: 'marketplace_notifications_enabled', label: 'Marketplace activity', sub: 'Listing saves, approvals and marketplace updates' },
  { key: 'financial_notifications_enabled', label: 'Wallet and payments', sub: 'Balance changes and important financial activity' },
  { key: 'growth_notifications_enabled', label: 'Growth and referrals', sub: 'Boost campaigns, referral status and rewards' },
  { key: 'admin_notifications_enabled', label: 'Account moderation', sub: 'Account status and moderation decisions' },
  { key: 'security_notifications_enabled', label: 'Security alerts', sub: 'Important account and security events' },
  { key: 'system_notifications_enabled', label: 'CenPaya updates', sub: 'Service notices and important platform updates' },
  { key: 'marketing_notifications_enabled', label: 'Offers and promotions', sub: 'Optional marketing and promotional messages' },
] as const;

type PrefKey = typeof PREFS[number]['key'];
type Preferences = Record<PrefKey, boolean>;

const DEFAULTS: Preferences = {
  push_enabled: true, email_enabled: true, sms_enabled: false,
  chat_notifications_enabled: true, social_notifications_enabled: true,
  comment_notifications_enabled: true, follower_notifications_enabled: true,
  friend_notifications_enabled: true, mention_notifications_enabled: true,
  order_notifications_enabled: true, marketplace_notifications_enabled: true,
  financial_notifications_enabled: true, growth_notifications_enabled: true, admin_notifications_enabled: true,
  security_notifications_enabled: true,
  system_notifications_enabled: true, marketing_notifications_enabled: false,
};

export default function SettingsNotifications() {
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pushState, setPushState] = useState<'idle'|'working'|'enabled'|'denied'|'unsupported'>('idle');

  useEffect(() => {
    supabaseApiRequest<{ data?: Partial<Preferences> }>('/api/notifications/preferences')
      .then(r => { if (r.data) setPrefs(p => ({ ...p, ...r.data })); })
      .catch((e: any) => alert(e.message || 'Could not load notification preferences'))
      .finally(() => setLoading(false));
  }, []);

  const toggle = (key: PrefKey) => setPrefs(p => ({ ...p, [key]: !p[key] }));
  const activatePush = async () => {
    setPushState('working');
    try {
      const { user } = await supabaseGetCurrentUser();
      const result = await enablePush(user.id);
      setPushState(result === 'granted' ? 'enabled' : result);
      if (result === 'granted') setPrefs(p => ({ ...p, push_enabled: true }));
    } catch (error) { setPushState('unsupported'); alert(error instanceof Error ? error.message : 'Could not enable push notifications.'); }
  };
  const save = async () => {
    setSaving(true);
    try {
      await supabaseApiRequest('/api/notifications/preferences', {
        method: 'PATCH', body: JSON.stringify(prefs),
      });
      alert('Notification preferences saved');
    } catch (e: any) {
      alert(e.message || 'Could not save preferences');
    } finally { setSaving(false); }
  };

  if (loading) return <div className="p-4 text-center text-xs">Loading notification settings...</div>;

  return <div className="px-3 py-3 pb-24">
    <div className="flex items-center gap-2 mb-3">
      <button onClick={() => navigate(-1)} className="text-brand"><ArrowLeft size={18} /></button>
      <div><h1 className="text-base font-bold text-navy dark:text-white">Notification settings</h1><p className="text-[10px] text-gray-500">Manage alerts across your CenPaya account</p></div>
    </div>
    <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm p-3 mb-3">
      <p className="text-[12px] font-bold text-navy dark:text-white">This device</p>
      <p className="text-[10px] text-gray-500 mb-2">Enable instant notifications on this browser or installed app.</p>
      <button type="button" onClick={activatePush} disabled={pushState==='working'||pushState==='enabled'} className="w-full bg-accent text-white font-bold py-2.5 rounded-xl text-[12px] disabled:opacity-50">
        {pushState==='working'?'Enabling...':pushState==='enabled'?'Notifications enabled':pushState==='denied'?'Permission denied':pushState==='unsupported'?'Push unavailable':'Enable push on this device'}
      </button>
    </div>
    <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm overflow-hidden mb-3">
      {PREFS.map((row, i) => <div key={row.key} className={`p-3 flex items-center justify-between gap-3 ${i > 0 ? 'border-t border-gray-100 dark:border-darkline' : ''}`}>
        <div className="min-w-0"><p className="text-[12px] font-bold text-navy dark:text-white">{row.label}</p><p className="text-[10px] text-gray-500">{row.sub}</p></div>
        <button type="button" role="switch" aria-checked={prefs[row.key]} aria-label={row.label}
          onClick={() => toggle(row.key)}
          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${prefs[row.key] ? 'bg-accent' : 'bg-gray-300 dark:bg-darkline'}`}>
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${prefs[row.key] ? 'translate-x-5' : ''}`} />
        </button>
      </div>)}
    </div>
    <button onClick={save} disabled={saving} className="w-full bg-accent text-white font-bold py-3 rounded-xl text-[13px] disabled:opacity-50 flex items-center justify-center gap-1">
      <Check size={14} /> {saving ? 'Saving...' : 'Save preferences'}
    </button>
  </div>;
}
