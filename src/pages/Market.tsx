import { useEffect, useState } from 'react';
import { searchMarket } from '../lib/marketCatalog';
import { useNavigate } from 'react-router-dom';
import { Search, Store, Briefcase, Zap, Plus, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { getCachedUser } from '../lib/cache';
import BoostModal from '../components/BoostModal';
import { InlineBoostBar } from '../components/InlineBoostBar';

export default function Market() {
  const navigate = useNavigate();
  const [listings, setListings] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [boostTarget, setBoostTarget] = useState<any>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<number | undefined>(undefined);
  const [showDemo, setShowDemo] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const me = await getCachedUser();
        setMeId(me?.id || null);
        const rows = await searchMarket('product');
        setListings((rows || []).map((row: any) => ({
          ...row,
          id: row.listing_id || row.id,
          title: row.product_title || row.title || 'Untitled',
          price: row.product_price ?? row.price_amount ?? row.price,
          currency_code: row.currency_code || 'XAF',
          location_city: row.city || row.location_city,
          seller_id: row.seller_id || row.merchant_id,
          images: Array.isArray(row.images) ? row.images
            : (row.images ? [row.images] : (row.image_url ? [row.image_url] : [])),
        })));
      } catch (err: any) {
        console.error('Market load error', err);
        setError(err?.message || 'Could not load marketplace');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const filtered = listings.filter(l =>
    (showDemo || !l.is_demo) &&
    (l.title || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="px-4 py-4 pb-24 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-4 px-1">
        <h1 className="text-[20px] font-bold text-navy dark:text-white">Marketplace</h1>
        <button
          onClick={() => navigate('/create-listing')}
          className="flex items-center gap-1 bg-[#12935a] text-white text-[12px] font-bold px-3 py-1.5 rounded-xl"
        >
          <Plus size={14} /> Sell
        </button>
      </div>

      {/* Shared Marketplace | Freelance switcher — always visible */}
      <div className="flex bg-gray-100 dark:bg-darkline rounded-full p-1 mb-4 shadow-inner">
        <button className="flex-1 py-2.5 text-[14px] font-bold rounded-full bg-white dark:bg-darkcard text-[#0a3d2b] dark:text-white shadow-sm flex items-center justify-center gap-2">
          <Store size={16} /> Marketplace
        </button>
        <button
          onClick={() => navigate('/services')}
          className="flex-1 py-2.5 text-[14px] font-bold rounded-full text-gray-500 flex items-center justify-center gap-2 hover:text-[#0a3d2b] transition-colors"
        >
          <Briefcase size={16} /> Freelance
        </button>
      </div>

      <div className="relative mb-6">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search products, sellers..."
          className="w-full pl-11 pr-4 py-3.5 border border-gray-200 dark:border-darkline rounded-pill bg-white dark:bg-darkcard text-[14px] text-ink outline-none"
        />
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 px-3 py-2 text-[12px] flex items-start gap-2">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="aspect-square bg-gray-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-10">
          <Store size={32} className="mx-auto text-gray-400 mb-3" />
          <p className="text-[15px] font-bold">No listings found</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filtered.map(l => {
            const cover = Array.isArray(l.images) ? l.images[0] : l.images;
            return (
              <div key={l.id} className="flex flex-col gap-2">
                <div className="bg-white rounded-[20px] shadow-sm overflow-hidden border border-gray-100">
                  <button
                    onClick={() => navigate(`/listing/${l.id}`)}
                    className="w-full aspect-square bg-gray-100 relative"
                  >
                    {cover
                      ? <img src={cover} alt="" className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center text-gray-400"><Store size={24} /></div>}
                  </button>
                  <div className="p-3">
                    <p className="text-[14px] font-bold line-clamp-1">{l.title}</p>
                    <p className="text-[15px] font-black text-[#12935a] mt-1">
                      {Number(l.price || 0).toLocaleString()} XAF
                    </p>
                    {l.location_city && (
                      <p className="text-[11px] text-gray-500 mt-0.5">{l.location_city}</p>
                    )}
                  </div>
                </div>
                <InlineBoostBar
                  itemId={l.id}
                  kind="listing"
                  isOwner={meId === l.seller_id}
                  onSelectPlan={(plan: any) => { setBoostTarget(l); setSelectedPlanId(plan.id); }}
                />
              </div>
            );
          })}
        </div>
      )}

      {boostTarget && (
        <BoostModal
          isOpen={!!boostTarget}
          onClose={() => { setBoostTarget(null); setSelectedPlanId(undefined); }}
          targetType="listing"
          targetId={boostTarget.id}
          targetTitle={boostTarget.title}
          initialPlanId={selectedPlanId}
        />
      )}
    </div>
  );
                                           }
