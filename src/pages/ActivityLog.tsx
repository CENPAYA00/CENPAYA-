import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Activity } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';

interface Entry { kind: string; title: string; detail: string | null; link: string | null; at: string }

export default function ActivityLog() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    supabaseApiRequest<{ data: Entry[] }>('/api/me/activity')
      .then(r => { if (active) setItems(r.data || []); })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Could not load your activity');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="px-4 py-4 pb-24 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6 mt-1">
        <button onClick={() => navigate(-1)} aria-label="Back" className="text-navy dark:text-white"><ArrowLeft size={22} /></button>
        <h1 className="text-lg font-extrabold text-navy dark:text-white">Activity log</h1>
      </div>
      {loading && <p className="text-center text-xs text-mute">Loading...</p>}
      {error && <p className="text-center text-sm text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <div className="bg-white dark:bg-darkcard rounded-[20px] p-8 text-center shadow-sm border border-gray-100 dark:border-darkline">
          <Activity size={28} className="mx-auto mb-2 text-mute" />
          <p className="text-sm text-mute">No recent activity yet</p>
        </div>
      )}
      <ul className="space-y-2">
        {items.map((entry, index) => (
          <li key={`${entry.kind}-${entry.at}-${index}`}>
            <button disabled={!entry.link} onClick={() => entry.link && navigate(entry.link)}
              className="w-full text-left bg-white dark:bg-darkcard rounded-2xl p-3 border border-gray-100 dark:border-darkline disabled:cursor-default">
              <p className="text-sm font-semibold text-navy dark:text-white">{entry.title}</p>
              {entry.detail && <p className="text-xs text-mute truncate">{entry.detail}</p>}
              <p className="text-[11px] text-mute mt-0.5">{new Date(entry.at).toLocaleString()}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
