import { useEffect, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { getBoostEligibility, listBoostTiers } from '../lib/boostCatalog';
import { getCachedUser } from '../lib/cache';

type Tier = { id: number; code: string; price: number; duration_days: number; scope: string; label: string; description: string };

export default function BoostModal({ 
  isOpen, onClose, targetType, targetId, targetTitle, initialPlanId
}: { 
  isOpen: boolean; onClose: () => void; targetType: 'listing' | 'post'; targetId: string; targetTitle: string; initialPlanId?: number;
}) {
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [elig, setElig] = useState<any>(null);
  const [selectedTier, setSelectedTier] = useState<Tier | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setLoadError(null);
    
    Promise.all([
      listBoostTiers(),
      getBoostEligibility()
    ]).then(([fetchedTiers, eligibility]) => {
      // Defensively sort tiers by price so they display in order from cheapest to most expensive
      const sortedTiers = [...fetchedTiers].sort((a, b) => a.price - b.price);
      setTiers(sortedTiers);
      setElig(eligibility);
      if (initialPlanId) {
        const match = sortedTiers.find((x: Tier) => x.id === initialPlanId);
        if (match) setSelectedTier(match);
      }
    }).catch((error: unknown) => {
      setLoadError(error instanceof Error ? error.message : 'Could not load boost options.');
    }).finally(() => setLoading(false));
  }, [isOpen, initialPlanId]);

  const purchase = async (useFree: boolean) => {
    if (!selectedTier) return;
    if (targetType !== 'listing') {
      alert('Boosting social posts is not available until its dedicated financial settlement is implemented.');
      return;
    }
    setBusy(true);
    let data: any;
    try {
      const result = await supabaseApiRequest<{ data: any }>('/api/v1/boosts', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: targetId,
          tier_code: selectedTier.code,
          idempotency_key: crypto.randomUUID(),
          use_free: useFree,
        }),
      });
      data = result.data;
      if (!data?.ok) throw new Error(data?.error || 'Boost failed.');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Boost failed.');
      setBusy(false);
      return;
    }

    try {
      const me = await getCachedUser();
      if (me) {
        await supabaseApiRequest('/api/notifications', { method: 'POST', body: JSON.stringify({
          kind: 'system', title: 'Boost activated',
          body: `${selectedTier.label} — ${targetType} boosted until ${new Date(data.expires_at || data.until).toLocaleDateString()}`,
          link_url: `/${targetType}/${targetId}`,
        }) });
      }
    } catch (e) { console.warn(e); }

    alert(`Successfully boosted until ${new Date(data.until).toLocaleDateString()}`);
    onClose();
    window.location.reload();
  };

  // The database explicitly identifies the monthly free tier by code.
  const canUseFree = elig?.is_member && elig?.free_boosts_remaining > 0;
  const isFreeEligible = selectedTier && canUseFree && selectedTier.code === (elig?.free_boost_tier || 'boost_3d');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-lg bg-[#eef2f0] dark:bg-darkbg rounded-t-3xl shadow-2xl animate-slide-up max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-darkline">
          <div>
            <h2 className="text-[20px] font-bold text-navy dark:text-white">Boost this {targetType}</h2>
            <p className="text-[13px] text-mute truncate max-w-[250px]">{targetTitle}</p>
          </div>
          <button onClick={onClose} className="p-2 bg-gray-200 dark:bg-darkline rounded-full cursor-pointer"><X size={20} /></button>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {loading && <p className="text-[12px] text-mute py-6 text-center">Loading boost plans…</p>}
          {loadError && <p role="alert" className="text-[12px] text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 mb-4">{loadError}</p>}
          {!loading && !loadError && tiers.length === 0 && <p className="text-[12px] text-mute py-6 text-center">No boost plans are available right now.</p>}
          
          {elig?.is_member && (
            <div className="bg-[#eaf6ef] dark:bg-[#12935a]/10 border border-[#12935a]/20 rounded-[16px] p-4 mb-5 flex items-start gap-3">
              <Sparkles size={20} className="text-[#12935a] mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-[14px] font-bold text-[#0a3d2b] dark:text-white">Premium free boosts</p>
                <p className="text-[13px] text-[#3e4f47] dark:text-gray-300 mt-0.5">{elig.free_boosts_remaining} free 3-day boost remaining</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 mb-6">
            {tiers.map(t => {
              const isSel = selectedTier?.id === t.id;
              const showFree = canUseFree && t.code === (elig?.free_boost_tier || 'boost_3d');
              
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
            })}
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-darkline pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
          {isFreeEligible ? (
            <button onClick={() => purchase(true)} disabled={busy} className="w-full bg-[#12935a] text-white font-bold py-3.5 rounded-[14px] text-[15px] disabled:opacity-50">
              {busy ? 'Processing...' : 'Use free premium boost'}
            </button>
          ) : (
            <button onClick={() => purchase(false)} disabled={busy || !selectedTier} className="w-full bg-[#12935a] text-white font-bold py-3.5 rounded-[14px] text-[15px] disabled:opacity-50">
              {busy ? 'Processing...' : selectedTier ? `Pay ${selectedTier.price.toLocaleString()} XAF from wallet` : 'Select a plan'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
        }
