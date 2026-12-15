import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Zap, Store, FileText, Check, Sparkles } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { getBoostEligibility, listBoostTiers, listMyBoostTargets, updateMyBoostCampaign } from '../lib/boostCatalog';
import { getCachedUser } from '../lib/cache';

type Tier = { id: number; code: string; price: number; duration_days: number; scope: string; label: string; description: string };
type Campaign = { id: string; listing_id: string; listing_title: string; status: string; tier_code: string; amount: number; currency_code: string; ends_at: string; created_at: string };
type Target = {
  type: 'listing' | 'post';
  id: string;
  title: string;
  image?: string | null;
  boosted_until?: string | null;
  post_type?: string;
  bg_color?: string | null;
};

const resolveUrl = (value: string): string => (!value ? '' : /^(https?:|data:|blob:)/i.test(value) ? value : '');

function getColoredStyle(id: string): React.CSSProperties {
  switch (id) {
    case 'pink':           return { backgroundColor: '#E40046', color: '#ffffff' };
    case 'charcoal':       return { backgroundColor: '#1C1E21', color: '#ffffff' };
    case 'blue':           return { backgroundColor: '#1877F2', color: '#ffffff' };
    case 'maroon':         return { backgroundColor: '#6B1426', color: '#ffffff' };
    case 'purple-magenta': return { backgroundImage: 'linear-gradient(135deg, #7F00FF, #E100FF)', color: '#ffffff' };
    case 'sunset':         return { backgroundImage: 'linear-gradient(45deg, #FF416C, #FF4B2B)', color: '#ffffff' };
    case 'cyan-blue':      return { backgroundImage: 'linear-gradient(180deg, #00B4DB, #0083B0)', color: '#ffffff' };
    default:               return { backgroundColor: '#1877F2', color: '#ffffff' };
  }
}

const safe = <T,>(p: Promise<T>, fallback: T, label: string): Promise<T> =>
  p.catch(err => { console.warn(`[Boosted] ${label} failed:`, err); return fallback; });

export default function Boosted() {
  const navigate = useNavigate();
  const [listings, setListings] = useState<Target[]>([]);
  const [posts, setPosts] = useState<Target[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [elig, setElig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Target | null>(null);
  const [selectedTier, setSelectedTier] = useState<Tier | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const load = async () => {
      setLoadError(null);
      try {
        const [tiersResult, eligibilityResult, targetsResult] = await Promise.all([
          safe(listBoostTiers(), [] as Tier[], 'tiers'),
          safe(getBoostEligibility(), null as any, 'eligibility'),
          safe(listMyBoostTargets(), { listings: [], campaigns: [], posts: [] } as any, 'targets'),
        ]);

        const sortedTiers = [...(tiersResult || [])].sort((a, b) => a.price - b.price);
        setTiers(sortedTiers);
        setSelectedTier(current => current || sortedTiers[0] || null);
        setElig(eligibilityResult || null);

        const titleById = new Map<string, string>(
          (targetsResult?.listings || []).map((listing: any): [string, string] => [
            String(listing.id), String(listing.title || 'Marketplace listing'),
          ]),
        );
        setCampaigns((targetsResult?.campaigns || []).map((campaign: any) => ({
          ...campaign,
          listing_title: titleById.get(campaign.listing_id) || 'Marketplace listing',
        })));
        setListings((targetsResult?.listings || []).map((listing: any) => {
          const rawImg = Array.isArray(listing.images) ? listing.images[0] :
            (typeof listing.images === 'string' ? listing.images.split(',')[0] : null);
          return {
            type: 'listing' as const,
            id: listing.id,
            title: listing.title || 'Marketplace listing',
            image: rawImg ? resolveUrl(rawImg) : null,
            boosted_until: listing.boosted_until,
          };
        }));
        setPosts([]);

        if (!tiersResult?.length) setLoadError('Boost plans could not be loaded. Please try again shortly.');
      } catch (error: any) {
        console.error('[CenPaya] Boost screen load failed:', error);
        setLoadError(error instanceof Error ? error.message : 'Could not load boost options.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const purchase = async (useFree: boolean) => {
    if (!selected || !selectedTier) return;
    if (selected.type !== 'listing') {
      setToast({ kind: 'error', message: 'Social post boosting is unavailable until its dedicated financial settlement is implemented.' });
      return;
    }
    setBusy(true);
    setToast(null);

    let data: any;
    try {
      const result = await supabaseApiRequest<{ data: any }>('/api/v1/boosts', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: selected.id,
          tier_code: selectedTier.code,
          idempotency_key: crypto.randomUUID(),
          use_free: useFree,
        }),
      });
      data = result.data;
      if (!data?.ok) throw new Error(data?.error || 'Boost failed.');
    } catch (error) {
      const msg = (error instanceof Error ? error.message : 'Boost failed.').toLowerCase();
      const friendly =
        msg.includes('insufficient') ? 'Insufficient funds. Top up your wallet first.' :
        msg.includes('free') ? 'You have used your free monthly boosts.' :
        msg.includes('404') || msg.includes('not found') ? 'Boost service is not available. Please try again later.' :
        (error instanceof Error ? error.message : 'Boost failed.');
      setToast({ kind: 'error', message: friendly });
      setBusy(false);
      return;
    }

    try {
      const me = await getCachedUser();
      if (me) {
        await supabaseApiRequest('/api/notifications', {
          method: 'POST',
          body: JSON.stringify({
            kind: 'system', title: 'Boost activated',
            body: `${selectedTier.label} — ${selected.type} boosted until ${new Date(data.expires_at || data.until).toLocaleDateString()}`,
            link_url: `/${selected.type}/${selected.id}`,
          }),
        });
      }
    } catch (e) { console.warn('boost notification failed', e); }

    setToast({ kind: 'success', message: `Boosted until ${new Date(data.expires_at || data.until).toLocaleDateString()}` });
    setSelected(null);
    setSelectedTier(null);
    setBusy(false);
    setTimeout(() => window.location.reload(), 1200);
  };

  const updateCampaign = async (campaign: Campaign) => {
    const next = campaign.status === 'paused' ? 'active' : 'paused';
    try {
      await updateMyBoostCampaign(campaign.id, next);
      setCampaigns(current => current.map(item => item.id === campaign.id ? { ...item, status: next } : item));
      setToast({ kind: 'success', message: next === 'paused' ? 'Campaign paused' : 'Campaign resumed' });
    } catch (error) {
      setToast({ kind: 'error', message: error instanceof Error ? error.message : 'Could not update campaign' });
    }
  };

  const canUseFree = elig?.is_member && elig?.free_boosts_remaining > 0;
  const isFreeEligible = selectedTier && canUseFree && selectedTier.code === (elig?.free_boost_tier || 'boost_3d');

  if (loading) return <div className="px-4 py-4 pb-24"><div className="h-40 bg-gray-200 dark:bg-darkcard rounded-[20px] animate-pulse" /></div>;

  const renderTargetCard = (item: Target) => {
    const active = item.boosted_until && new Date(item.boosted_until) > new Date();
    const isSel = selected?.type === item.type && selected.id === item.id;

    if (item.type === 'post' && item.post_type === 'colored' && item.bg_color) {
      const bgStyle = getColoredStyle(item.bg_color);
      return (
        <button
          key={item.id}
          onClick={() => setSelected(item)}
          className={`w-full flex flex-col rounded-[20px] border-2 text-left transition-all active:scale-[0.99] mb-4 overflow-hidden ${
            isSel ? 'border-[#12935a] bg-[#f1faf5] dark:bg-[#12935a]/10' : 'border-transparent bg-white dark:bg-darkcard shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between p-3 border-b border-gray-100 dark:border-darkline">
            <span className="text-[13px] font-bold text-navy dark:text-white">Colored Post</span>
            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${isSel ? 'bg-[#12935a] border-[#12935a] text-white' : 'border-gray-300 text-transparent'}`}>
              <Check size={14} strokeWidth={3} />
            </div>
          </div>
          <div style={bgStyle} className="py-12 px-6 flex items-center justify-center min-h-[160px]">
            <p className="text-[16px] font-bold text-center whitespace-pre-wrap leading-relaxed">{item.title}</p>
          </div>
          {active && (
            <p className="text-[12px] text-[#12935a] font-bold px-3 py-2 flex items-center gap-1 bg-white dark:bg-darkcard">
              <Check size={12} /> Boosted until {new Date(item.boosted_until!).toLocaleDateString()}
            </p>
          )}
        </button>
      );
    }

    return (
      <button
        key={item.id}
        onClick={() => setSelected(item)}
        className={`w-full flex flex-col rounded-[20px] border-2 text-left transition-all active:scale-[0.99] mb-4 overflow-hidden ${
          isSel ? 'border-[#12935a] bg-[#f1faf5] dark:bg-[#12935a]/10' : 'border-transparent bg-white dark:bg-darkcard shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between p-3 border-b border-gray-100 dark:border-darkline">
          <span className="text-[13px] font-bold text-navy dark:text-white">{item.type === 'listing' ? 'Listing' : 'Media Post'}</span>
          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${isSel ? 'bg-[#12935a] border-[#12935a] text-white' : 'border-gray-300 text-transparent'}`}>
            <Check size={14} strokeWidth={3} />
          </div>
        </div>
        {item.image ? (
          <img src={item.image} alt="" className="w-full h-48 object-cover bg-gray-100" />
        ) : (
          <div className="w-full h-32 bg-gradient-to-br from-[#14a465] to-[#0a3d2b] text-white flex items-center justify-center">
            <FileText size={40} className="opacity-80" />
          </div>
        )}
        <div className="p-4">
          <p className="text-[15px] font-semibold text-navy dark:text-white leading-relaxed break-words whitespace-pre-wrap">{item.title}</p>
          {active && (
            <p className="text-[12px] text-[#12935a] font-bold mt-2 flex items-center gap-1">
              <Check size={12} /> Boosted until {new Date(item.boosted_until!).toLocaleDateString()}
            </p>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="px-4 py-4 pb-32 max-w-2xl mx-auto">
      {toast && (
        <div className={`fixed top-4 left-4 right-4 z-[300] rounded-[16px] shadow-lg p-4 text-[14px] font-bold flex items-start gap-2 ${toast.kind === 'error' ? 'bg-[#e5484d] text-white' : 'bg-[#12935a] text-white'}`}>
          <span className="flex-1">{toast.message}</span>
          <button onClick={() => setToast(null)} className="text-white/80">✕</button>
        </div>
      )}

      <div className="flex items-center gap-3 mb-5 mt-1">
        <button onClick={() => navigate(-1)} className="text-navy dark:text-white"><ArrowLeft size={22} /></button>
        <h1 className="text-[22px] font-bold text-navy dark:text-white">Boost</h1>
      </div>

      {elig?.is_member && (
        <div className="bg-[#eaf6ef] dark:bg-[#12935a]/10 border border-[#12935a]/20 rounded-[16px] p-4 mb-6 flex items-start gap-3">
          <Sparkles size={20} className="text-[#12935a] mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-[14px] font-bold text-[#0a3d2b] dark:text-white">Premium free boosts</p>
            <p className="text-[13px] text-[#3e4f47] dark:text-gray-300 mt-0.5">{elig.free_boosts_remaining} free 3-day boost remaining this month</p>
          </div>
        </div>
      )}

      {loadError && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 p-3 mb-4 text-[12px]">{loadError}</div>}

      <p className="text-[12px] font-bold text-mute uppercase tracking-widest mb-3">Boost plans</p>
      <div className="grid grid-cols-2 gap-3 mb-6">
        {tiers.length === 0 ? (
          <p className="col-span-2 text-[12px] text-mute bg-white dark:bg-darkcard rounded-xl p-4">No boost plans are available right now.</p>
        ) : (
          tiers.map(t => {
            const isSel = selectedTier?.id === t.id;
            const showFree = t.code === (elig?.free_boost_tier || 'boost_3d') && canUseFree;
            return (
              <button key={t.id} onClick={() => setSelectedTier(t)}
                className={`p-4 rounded-[20px] border-2 text-left transition-all ${isSel ? 'border-[#12935a] bg-[#f1faf5] dark:bg-[#12935a]/10 shadow-sm' : 'border-transparent bg-white dark:bg-darkcard shadow-sm'}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-mute">{t.scope || 'Listing'}</span>
                  {showFree && <span className="text-[10px] font-bold bg-[#12935a] text-white px-2 py-0.5 rounded-md">FREE</span>}
                </div>
                <p className="text-[18px] font-bold text-[#0a3d2b] dark:text-white">{t.price.toLocaleString()} <span className="text-[12px] font-semibold text-mute">XAF</span></p>
                <p className="text-[13px] font-semibold text-navy dark:text-gray-200 mt-1">{t.label}</p>
                <p className="text-[12px] text-mute mt-0.5">{t.duration_days} days</p>
              </button>
            );
          })
        )}
      </div>

      {selectedTier && <p className="text-[13px] text-mute mb-5 px-1">{selectedTier.description}</p>}

      <section className="mt-8 mb-8">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[12px] font-bold text-mute uppercase tracking-widest">My boost campaigns</p>
          <span className="text-[10px] text-mute">{campaigns.length} total</span>
        </div>
        {campaigns.length === 0 ? (
          <p className="text-[12px] text-mute bg-white dark:bg-darkcard rounded-xl p-4">Your activated listing boosts and performance reports will appear here.</p>
        ) : campaigns.map(campaign => (
          <div key={campaign.id} className="bg-white dark:bg-darkcard rounded-2xl p-4 mb-3 border border-gray-100 dark:border-darkline">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-navy dark:text-white truncate">{campaign.listing_title}</p>
                <p className="text-[11px] text-mute mt-1">{campaign.tier_code} · {Number(campaign.amount || 0).toLocaleString()} {campaign.currency_code}</p>
                <p className="text-[10px] text-mute mt-1">{campaign.status} · ends {new Date(campaign.ends_at).toLocaleDateString()}</p>
              </div>
              {['active', 'paused'].includes(campaign.status) && new Date(campaign.ends_at) > new Date() && (
                <button onClick={() => void updateCampaign(campaign)} className="shrink-0 text-[11px] font-bold text-[#12935a] border border-[#12935a]/40 rounded-lg px-3 py-2">
                  {campaign.status === 'paused' ? 'Resume' : 'Pause'}
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      <p className="text-[12px] font-bold text-mute uppercase tracking-widest mb-3 mt-8">Choose what to boost</p>

      {listings.length > 0 && (
        <>
          <div className="flex items-center gap-2 mb-3 px-1"><Store size={16} className="text-mute" /><p className="text-[12px] font-bold text-mute uppercase tracking-widest">Listings</p></div>
          {listings.map(l => renderTargetCard(l))}
        </>
      )}

      {posts.length > 0 && (
        <>
          <div className="flex items-center gap-2 mt-6 mb-3 px-1"><FileText size={16} className="text-mute" /><p className="text-[12px] font-bold text-mute uppercase tracking-widest">Posts</p></div>
          {posts.map(p => renderTargetCard(p))}
        </>
      )}

      {listings.length === 0 && posts.length === 0 && (
        <div className="bg-white dark:bg-darkcard rounded-[20px] p-8 text-center shadow-sm mt-4 border border-gray-100 dark:border-darkline">
          <Zap size={32} className="mx-auto text-gray-400 mb-3" />
          <p className="text-[15px] font-bold text-navy dark:text-white">Nothing to boost yet</p>
          <p className="text-[13px] text-mute mt-1">Create a marketplace listing first. You can boost active product and service listings.</p>
          <button onClick={() => navigate('/create-listing')} className="mt-4 rounded-xl bg-[#12935a] px-5 py-2.5 text-[12px] font-bold text-white">Create a listing</button>
        </div>
      )}

      {selectedTier && (
        <div className="fixed bottom-[90px] left-0 right-0 px-4 z-50 pointer-events-none">
          <div className="bg-white dark:bg-darkcard rounded-[20px] shadow-[0_8px_30px_rgba(0,0,0,0.15)] p-4 max-w-[600px] mx-auto border border-gray-100 dark:border-darkline pointer-events-auto">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[15px] font-bold text-navy dark:text-white">{selectedTier.label} · {selectedTier.duration_days}d</p>
                <p className="text-[12px] text-mute mt-0.5">{selected ? `Targeting: ${selectedTier.scope}` : 'Choose a listing below to continue.'}</p>
              </div>
              <p className="text-[18px] font-bold text-[#12935a]">{selectedTier.price.toLocaleString()} XAF</p>
            </div>
            {isFreeEligible ? (
              <button onClick={() => purchase(true)} disabled={busy || !selected} className="w-full bg-[#12935a] text-white font-bold py-3.5 rounded-[14px] text-[15px] disabled:opacity-50 active:scale-95 transition-transform">
                {busy ? 'Processing...' : selected ? 'Use free premium boost' : 'Choose a listing to continue'}
              </button>
            ) : (
              <button onClick={() => purchase(false)} disabled={busy || !selected} className="w-full bg-[#12935a] text-white font-bold py-3.5 rounded-[14px] text-[15px] disabled:opacity-50 active:scale-95 transition-transform">
                {busy ? 'Processing...' : selected ? `Pay ${selectedTier.price.toLocaleString()} XAF from wallet` : 'Choose a listing to continue'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
                                   }
