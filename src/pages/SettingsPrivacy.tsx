import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';

export default function SettingsPrivacy() {
  const navigate = useNavigate();
  const [visibility, setVisibility] = useState<'public' | 'nobody'>('public');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabaseApiRequest<{ data?: { profile_visibility?: 'public' | 'followers' | 'nobody' } }>('/api/me/privacy')
      .then(r => {
        if (r.data?.profile_visibility) {
          setVisibility(r.data.profile_visibility === 'public' ? 'public' : 'nobody');
        }
      })
      .catch((e: any) => alert(e.message || 'Could not load privacy settings'))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await supabaseApiRequest('/api/me/privacy', {
        method: 'PATCH',
        body: JSON.stringify({ profile_visibility: visibility }),
      });
      alert('Saved');
      navigate(-1);
    } catch (e: any) {
      alert(e.message || 'Could not save privacy settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-4 text-center text-xs">Loading...</div>;

  const options = [
    { key: 'public' as const, label: 'Public', sub: 'Anyone on CenPaya can view your profile' },
    { key: 'nobody' as const, label: 'Private', sub: 'Your profile is hidden from other users' },
  ];

  return (
    <div className="px-3 py-3 pb-24">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate(-1)} className="text-brand"><ArrowLeft size={18} /></button>
        <h1 className="text-base font-bold text-navy dark:text-white">Profile visibility</h1>
      </div>
      <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm p-3 mb-3">
        <p className="text-[11px] font-bold text-navy dark:text-white mb-2">Who can see your profile</p>
        {options.map(option => (
          <button
            key={option.key}
            onClick={() => setVisibility(option.key)}
            className={`w-full p-3 rounded-xl border-2 mb-2 flex items-center gap-3 text-left ${
              visibility === option.key ? 'border-accent bg-accent/5' : 'border-gray-200 dark:border-darkline'
            }`}
          >
            <div className="flex-1">
              <p className="text-[12px] font-bold text-navy dark:text-white">{option.label}</p>
              <p className="text-[10px] text-gray-500">{option.sub}</p>
            </div>
            {visibility === option.key && <Check size={16} className="text-accent" />}
          </button>
        ))}
      </div>
      <button onClick={save} disabled={saving} className="w-full bg-accent text-white font-bold py-3 rounded-xl text-xs disabled:opacity-50">
        {saving ? 'Saving...' : 'Save profile visibility'}
      </button>
    </div>
  );
}
