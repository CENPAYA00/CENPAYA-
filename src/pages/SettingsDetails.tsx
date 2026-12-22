import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';

type Visibility = 'public' | 'followers' | 'private';
type DetailsVisibility = { bio: Visibility; phone: Visibility; email: Visibility; joined: Visibility; occupation: Visibility; location: Visibility };
const DEFAULTS: DetailsVisibility = { bio: 'public', phone: 'private', email: 'private', joined: 'public', occupation: 'public', location: 'private' };

export default function SettingsDetails() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<DetailsVisibility>(DEFAULTS);

  useEffect(() => {
    supabaseApiRequest<{ data?: Partial<DetailsVisibility> }>('/api/me/profile-details-visibility')
      .then(r => {
        if (r.data) {
          const next = { ...DEFAULTS, ...r.data };
          (Object.keys(next) as (keyof DetailsVisibility)[]).forEach(key => {
            if (next[key] === 'followers') next[key] = 'private';
          });
          setValues(next);
        }
      })
      .catch((e: any) => alert(e.message || 'Could not load profile detail visibility'))
      .finally(() => setLoading(false));
  }, []);

  const set = (key: keyof DetailsVisibility, value: 'public' | 'private') =>
    setValues(current => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await supabaseApiRequest('/api/me/profile-details-visibility', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      alert('Saved');
      navigate(-1);
    } catch (e: any) {
      alert(e.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-4 text-center text-xs">Loading...</div>;

  const options = [
    { key: 'public' as const, label: 'Everyone', sub: 'Anyone can see this' },
    { key: 'private' as const, label: 'Only me', sub: 'No one else can see this' },
  ];

  const renderField = (title: string, key: keyof DetailsVisibility) => (
    <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm p-3 mb-3">
      <p className="text-[11px] font-bold text-navy dark:text-white mb-2">{title}</p>
      {options.map(option => (
        <button
          key={option.key}
          onClick={() => set(key, option.key)}
          className={`w-full p-3 rounded-xl border-2 mb-2 flex items-center gap-3 text-left ${
            values[key] === option.key ? 'border-accent bg-accent/5' : 'border-gray-200 dark:border-darkline'
          }`}
        >
          <div className="flex-1">
            <p className="text-[12px] font-bold text-navy dark:text-white">{option.label}</p>
            <p className="text-[10px] text-gray-500">{option.sub}</p>
          </div>
          {values[key] === option.key && <Check size={16} className="text-accent" />}
        </button>
      ))}
    </div>
  );

  return (
    <div className="px-3 py-3 pb-24">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate(-1)} className="text-brand"><ArrowLeft size={18} /></button>
        <h1 className="text-base font-bold text-navy dark:text-white">Profile information privacy</h1>
      </div>
      <div className="bg-white dark:bg-darkcard rounded-2xl p-3 mb-3">
        <p className="text-[10px] text-gray-600 dark:text-gray-300 leading-relaxed">
          Choose whether each part of your profile is visible to everyone or only to you.
        </p>
      </div>
      {renderField('Bio', 'bio')}
      {renderField('Phone number', 'phone')}
      {renderField('Email address', 'email')}
      {renderField('Join date', 'joined')}
      {renderField('Occupation', 'occupation')}
      {renderField('Location', 'location')}
      <button onClick={save} disabled={saving} className="w-full bg-accent text-white font-bold py-3 rounded-xl text-[13px] disabled:opacity-50">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </div>
  );
}
