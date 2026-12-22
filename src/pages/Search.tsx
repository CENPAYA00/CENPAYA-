import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Search as SearchIcon, X, Clock, Store, Briefcase } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import DemoBadge from '../components/DemoBadge';

type Context = 'market' | 'services';
type ResultKind = 'listing' | 'service';
type Result = {
  id: string;
  kind: ResultKind;
  title: string;
  subtitle?: string;
  cover?: string | null;
  meta?: string;
  is_demo?: boolean;
};

const RECENT_KEY = 'cenpaya_recent_searches';
const MAX_RECENT = 8;

export default function Search() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedContext = params.get('context');
  const contextParam: Context = requestedContext === 'services' ? 'services' : 'market';
  const [context, setContext] = useState<Context>(contextParam);

  const [query, setQuery] = useState(params.get('q') || '');
  const [debounced, setDebounced] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => { setContext(contextParam); setQuery(params.get('q') || ''); }, [contextParam, params]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) setRecent(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 280);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!debounced) {
      setResults([]);
      setSearchError('');
      return;
    }
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setSearchError('');
      try {
        const type = context;
        const { data } = await supabaseApiRequest<{ data: Result[] }>(
          `/api/search?q=${encodeURIComponent(debounced)}&type=${type}&limit=40`
        );
        const list: Result[] = data || [];

        if (!cancelled) setResults(list);
      } catch (error: any) {
        if (!cancelled) {
          setResults([]);
          setSearchError(error?.message || 'Search is temporarily unavailable. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => { cancelled = true; };
  }, [debounced, context]);

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recent.filter(r => r.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch {}
  };

  const removeRecent = (term: string) => {
    const next = recent.filter(r => r !== term);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch {}
  };

  const clearRecent = () => {
    setRecent([]);
    try { localStorage.removeItem(RECENT_KEY); } catch {}
  };

  const pickRecent = (term: string) => {
    setQuery(term);
  };

  const openResult = (r: Result) => {
    saveRecent(debounced || query);
    if (r.kind === 'listing') navigate(`/listing/${r.id}`);
    else navigate(`/service/${r.id}`);
  };

  const contextLabel = useMemo(() => {
    return context === 'market' ? 'Marketplace' : 'Freelance Services';
  }, [context]);

  const tabs: { key: Context; label: string }[] = [
    { key: 'market', label: 'Marketplace' },
    { key: 'services', label: 'Freelance' },
  ];

  return (
    <div className="min-h-screen bg-offwhite dark:bg-darkbg">
      <div className="sticky top-0 z-20 bg-white dark:bg-darkcard border-b border-gray-100 dark:border-darkline px-3 py-2.5 flex items-center gap-2">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 rounded-full flex items-center justify-center text-navy dark:text-white hover:bg-gray-100 dark:hover:bg-darkbg cursor-pointer"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="relative flex-1">
          <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { saveRecent(query); } }}
            placeholder={`Search ${contextLabel.toLowerCase()}...`}
            autoFocus
            className="w-full pl-9 pr-9 py-2.5 rounded-full bg-gray-100 dark:bg-darkbg border border-transparent focus:border-accent focus:bg-white dark:focus:bg-darkcard text-[13px] text-navy dark:text-white outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {debounced && (
        <div className="bg-white dark:bg-darkcard border-b border-gray-100 dark:border-darkline px-2 flex">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setContext(t.key)}
              className={`flex-1 py-2.5 text-[11px] font-bold border-b-2 cursor-pointer ${
                context === t.key
                  ? 'text-accent border-accent'
                  : 'text-gray-500 border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="px-3 py-3">
        {debounced ? (
          <>
            {loading && (
              <div className="space-y-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-16 bg-white dark:bg-darkcard rounded-xl animate-pulse" />
                ))}
              </div>
            )}

            {!loading && searchError && (
              <div role="alert" className="bg-white dark:bg-darkcard rounded-2xl p-6 text-center shadow-sm">
                <SearchIcon size={28} className="mx-auto text-gray-400 mb-2" />
                <p className="text-[11px] font-bold text-navy dark:text-white">Search could not be completed</p>
                <p className="text-[10px] text-gray-500 mt-1">{searchError}</p>
              </div>
            )}

            {!loading && !searchError && results.length === 0 && (
              <div className="bg-white dark:bg-darkcard rounded-2xl p-6 text-center shadow-sm">
                <SearchIcon size={28} className="mx-auto text-gray-400 mb-2" />
                <p className="text-[11px] font-bold text-navy dark:text-white">No results for "{debounced}"</p>
                <p className="text-[10px] text-gray-500 mt-1">Try different keywords or switch tabs.</p>
              </div>
            )}

            {!loading && results.map(r => (
              <button
                key={`${r.kind}-${r.id}`}
                onClick={() => openResult(r)}
                className="w-full bg-white dark:bg-darkcard rounded-xl shadow-sm mb-2 p-2.5 flex items-center gap-3 text-left cursor-pointer hover:bg-gray-50 dark:hover:bg-darkbg"
              >
                <div className="w-12 h-12 rounded-lg bg-gray-100 dark:bg-darkbg shrink-0 flex items-center justify-center overflow-hidden">
                  {r.cover ? (
                    <img src={r.cover} alt="" className="w-full h-full object-cover" />
                  ) : r.kind === 'listing' ? (
                    <Store size={18} className="text-gray-400" />
                  ) : (
                    <Briefcase size={18} className="text-gray-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="text-[12px] font-bold text-navy dark:text-white truncate">{r.title}</p>
                    {r.is_demo && <DemoBadge />}
                  </div>
                  {r.subtitle && (
                    <p className="text-[10px] text-gray-500 truncate mt-0.5">{r.subtitle}</p>
                  )}
                  {r.meta && (
                    <p className="text-[10px] text-accent font-bold mt-0.5">{r.meta}</p>
                  )}
                </div>
              </button>
            ))}
          </>
        ) : (
          <>
            {recent.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-bold text-navy dark:text-white">Recent</p>
                  <button
                    onClick={clearRecent}
                    className="text-[10px] font-bold text-accent cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
                {recent.map(term => (
                  <div
                    key={term}
                    className="w-full flex items-center gap-3 py-2.5 border-b border-gray-100 dark:border-darkline"
                  >
                    <button
                      onClick={() => pickRecent(term)}
                      className="flex-1 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <Clock size={14} className="text-gray-400 shrink-0" />
                      <span className="text-[12px] text-navy dark:text-white truncate">{term}</span>
                    </button>
                    <button
                      onClick={() => removeRecent(term)}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-darkbg cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {recent.length === 0 && (
              <div className="text-center py-12">
                <SearchIcon size={32} className="mx-auto text-gray-400 mb-3" />
                <p className="text-[11px] font-bold text-navy dark:text-white">Start searching</p>
                <p className="text-[10px] text-gray-500 mt-1">
                  {context === 'market' ? 'Try a product, brand, or seller.' : 'Try a service, skill, or freelancer.'}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
            }
