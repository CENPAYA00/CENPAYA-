import { useEffect, useState } from 'react';
import { getMyWallet } from '../lib/walletBalance';
import { getMyPaymentPreferences, saveMyPaymentPreferences } from '../lib/paymentPreferences';
import { supabaseApiRequest, supabaseGetCurrentUser } from '../lib/supabaseApi';
import { useNavigate } from 'react-router-dom';
import { Copy, Check, TrendingUp, Sparkles, Users, Gift, Link2, ArrowDownToLine, Smartphone } from 'lucide-react';
import Select from '../components/Select';
import { PaymentMethodLogo, METHOD_LABELS } from '../components/PaymentMethodLogo';

export default function Referrals() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [referralLink, setReferralLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [countries, setCountries] = useState<any[]>([]);
  const [selectedCountry, setSelectedCountry] = useState('CM');
  const [provider, setProvider] = useState('mtn_momo');
  const [phone, setPhone] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const { user } = await supabaseGetCurrentUser();
        if (!user) throw new Error('Please sign in to view referrals.');
        
        const [refRes, walletRes, prefsRes] = await Promise.all([
          supabaseApiRequest<any>('/api/v1/referrals').catch(() => ({ data: null })),
          getMyWallet().then(data => ({ data })).catch(() => ({ data: null })),
          getMyPaymentPreferences().catch(() => null),
        ]);

        if (!active) return;

        // FIX: Generate link even if referral_code is missing
        const code = refRes.data?.referral_code || user.id.slice(0, 8).toUpperCase();
        setReferralLink(`${window.location.origin}/signup?ref=${encodeURIComponent(code)}`);
        
        const countriesList = (prefsRes?.countries || []).map((item:any) => ({
          code: item.country_iso, name: item.name, phone_prefix: item.phone_prefix, enabled_methods: item.enabled_methods || [],
        }));
        setCountries(countriesList);
        const profile: any = prefsRes?.profile || {};
        setSelectedCountry(profile.country_iso || 'CM');
        if (profile.momo_number) setPhone(String(profile.momo_number).replace(/^\+\d+\s?/, ''));
        if (profile.momo_provider) setProvider(profile.momo_provider);
        
        setDashboard({
          direct_referrals_count: Number(refRes.data?.direct_referrals_count || 0),
          subscribed_referrals_count: Number(refRes.data?.subscribed_referrals_count || 0),
          total_points: Number(refRes.data?.total_points || 0),
          available_earnings: Number(walletRes.data?.referral_earnings_available ?? refRes.data?.available_earnings ?? 0),
          referrals: Array.isArray(refRes.data?.referrals) ? refRes.data.referrals : [],
        });
      } catch (error:any) {
        if (active) setLoadError(error.message || 'Could not load your referral dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { alert('Could not copy.'); }
  };

  const savePrefs = async () => {
    setSavingPrefs(true);
    try {
      const country = countries.find(c => c.code === selectedCountry);
      const prefix = country?.phone_prefix || '+237';
      await saveMyPaymentPreferences({
        country_iso: selectedCountry,
        momo_number: `${prefix} ${phone.trim()}`,
        momo_provider: provider,
      });
      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 2000);
    } catch (error:any) {
      setLoadError(error.message || 'Could not save payment preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (loading) return <div className="p-4 text-center text-xs animate-pulse">Loading referrals...</div>;

  const available = dashboard?.available_earnings || 0;
  const prefix = countries.find(c => c.code === selectedCountry)?.phone_prefix || '+237';

  return (
    <div className="px-3 py-3 pb-24">
      <h1 className="text-base font-bold text-navy dark:text-white mb-3">Referrals</h1>
      
      <div className="bg-gradient-to-br from-brand to-brand-dark p-4 rounded-2xl shadow-lg text-white mb-3">
        <p className="text-[9px] font-bold text-accent-light uppercase tracking-widest">Available to withdraw</p>
        <p className="text-2xl font-black mt-1">{available.toLocaleString()} <span className="text-sm">XAF</span></p>
        <button onClick={() => navigate('/withdraw?source=referral')} disabled={available < 2000} className="mt-3 bg-white text-brand font-bold text-[11px] px-4 py-2 rounded-lg flex items-center gap-1.5 disabled:opacity-50">
          <ArrowDownToLine size={13} /> Withdraw
        </button>
      </div>

      <div className="bg-white dark:bg-darkcard p-3 rounded-2xl shadow-sm mb-3">
        <p className="text-[11px] font-bold text-navy dark:text-white mb-2">Referral rewards</p>
        <p className="text-[10px] text-gray-600 dark:text-gray-300">Earn 500 XAF when a referred user makes their first monthly Premium payment, or 1,000 XAF for their first yearly Premium payment. Renewals do not earn another reward. Rewards are credited only after payment confirmation.</p>
      </div>

      <div className="bg-white dark:bg-darkcard p-3 rounded-2xl shadow-sm mb-3">
        <p className="text-[11px] font-bold text-navy dark:text-white mb-2">Your referral link</p>
        <div className="bg-gray-50 dark:bg-darkbg border border-gray-200 dark:border-darkline rounded-lg p-2 text-[10px] truncate mb-2">{referralLink}</div>
        <button onClick={copyLink} className={`w-full py-2.5 rounded-lg font-bold text-[11px] flex items-center justify-center gap-2 ${copied ? 'bg-green-500 text-white' : 'bg-accent text-white'}`}>
          {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy & Share</>}
        </button>
      </div>

      <div className="bg-white dark:bg-darkcard p-3 rounded-2xl shadow-sm mb-3">
        <p className="text-[11px] font-bold text-navy dark:text-white mb-2 flex items-center gap-2"><Smartphone size={13} className="text-accent" /> Withdrawal preferences</p>
        <Select label="Country" value={selectedCountry} onChange={setSelectedCountry} options={countries.map(c => ({ value: c.code, label: `${c.name} (${c.phone_prefix})` }))} placeholder="Choose country" />
        <div className="flex gap-2 mt-3 mb-2">
          <div className="px-3 py-2.5 bg-gray-100 dark:bg-darkline rounded-lg text-xs font-bold shrink-0">{prefix}</div>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="6XX XXX XXX" className="flex-1 p-2.5 border border-gray-200 rounded-lg bg-gray-50 text-xs" />
        </div>
        <button onClick={savePrefs} disabled={savingPrefs || !phone.trim()} className="w-full bg-accent text-white font-bold py-2.5 rounded-lg text-[11px] disabled:opacity-50">
          {prefsSaved ? 'Saved' : savingPrefs ? 'Saving…' : 'Save preferences'}
        </button>
      </div>
    </div>
  );
            }
