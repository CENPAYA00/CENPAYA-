import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Smartphone, AlertCircle, Check } from 'lucide-react';
import { supabaseWorkerRequest } from '../lib/supabaseWorkerApi';
import { supabaseApiRequest } from '../lib/supabaseApi';
import { getCachedUser } from '../lib/cache';
import { PaymentMethodLogo, METHOD_LABELS } from '../components/PaymentMethodLogo';

type Method = 'mtn_momo' | 'orange_money';
const METHODS: Method[] = ['mtn_momo', 'orange_money'];
const MIN = 2000;

export default function ReferralWithdraw() {
  const navigate = useNavigate();
  const [available, setAvailable] = useState(0);
  const [amount, setAmount] = useState('');
  const [provider, setProvider] = useState<Method>('mtn_momo');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const load = async () => {
      const me = await getCachedUser();
      if (!me) return;
      const [walletRes, profileRes] = await Promise.all([
        supabaseWorkerRequest<{ data: { referral_earnings_available?: number } }>('/api/v1/wallet'),
        supabaseApiRequest<{ data: any }>('/api/me/personal-details'),
      ]);
      const profile = profileRes.data;
      if (walletRes.data) setAvailable(walletRes.data.referral_earnings_available || 0);
      if (profile?.momo_number) {
        setPhone(profile.momo_number);
        if (profile.momo_provider) setProvider(profile.momo_provider as Method);
      } else if (profile?.phone) {
        setPhone(profile.phone);
      }
    };
    load();
  }, []);

  const submit = async () => {
    setErrorMsg('');
    const amt = parseFloat(amount);
    if (!amt || amt < MIN) return setErrorMsg(`Minimum withdrawal is ${MIN.toLocaleString()} XAF.`);
    if (amt > available) return setErrorMsg('Amount exceeds available earnings.');
    if (!phone || phone.trim().length < 8) return setErrorMsg('Enter a valid MoMo number.');

    setLoading(true);
    try {
      await supabaseWorkerRequest('/api/v1/wallet/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amount: amt, gateway_provider: 'FAPSHI', destination_provider: provider, source_bucket: 'referral', destination_phone: phone.trim(), idempotency_key: crypto.randomUUID() }),
      });
    } catch (error: unknown) {
      setErrorMsg(error instanceof Error ? error.message : 'Withdrawal failed.');
      setLoading(false);
      return;
    }

    setSuccess(true);
    setTimeout(() => navigate('/referrals'), 1800);
  };

  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="w-16 h-16 rounded-full bg-accent/15 flex items-center justify-center mb-3">
          <Check size={28} className="text-accent" />
        </div>
        <p className="text-[13px] font-bold text-navy dark:text-white">Withdrawal requested</p>
        <p className="text-[10px] text-gray-500 mt-1">You will be notified once it's processed.</p>
      </div>
    );
  }

  return (
    <div className="px-3 py-3 pb-24">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate(-1)} className="text-brand"><ArrowLeft size={18} /></button>
        <h1 className="text-base font-bold text-navy dark:text-white">Withdraw referral earnings</h1>
      </div>

      <div className="bg-gradient-to-br from-brand to-brand-dark p-4 rounded-2xl text-white mb-3">
        <p className="text-[10px] text-white/70 uppercase tracking-widest">Available</p>
        <p className="text-2xl font-black mt-1">{available.toLocaleString()} <span className="text-sm">XAF</span></p>
      </div>

      <div className="bg-white dark:bg-darkcard p-3 rounded-2xl shadow-sm mb-3">
        <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-400 mb-1">Amount (XAF)</label>
        <input
          type="number"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          placeholder={`Min ${MIN}`}
          className="w-full p-2.5 border border-gray-200 dark:border-darkline rounded-lg bg-gray-50 dark:bg-darkbg text-xs mb-1"
        />
        <p className="text-[9px] text-gray-400">Minimum: {MIN.toLocaleString()} XAF · Fee: 0%</p>
      </div>

      <div className="bg-white dark:bg-darkcard p-3 rounded-2xl shadow-sm mb-3">
        <p className="text-[10px] font-bold text-gray-600 dark:text-gray-400 mb-2">Method</p>
        <div className="grid grid-cols-2 gap-2">
          {METHODS.map(m => (
            <button
              key={m}
              onClick={() => setProvider(m)}
              className={`p-2.5 rounded-xl border-2 flex items-center gap-2 ${
                provider === m ? 'border-accent bg-accent/5' : 'border-gray-200 dark:border-darkline'
              }`}
            >
              <PaymentMethodLogo method={m} size={28} />
              <p className="text-[10px] font-bold text-navy dark:text-white text-left">
                {METHOD_LABELS[m].split(' ')[0]}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-darkcard p-3 rounded-2xl shadow-sm mb-3">
        <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-400 mb-1 flex items-center gap-1">
          <Smartphone size={11} /> MoMo Number
        </label>
        <input
          type="tel"
          value={phone}
          onChange={e => setPhone(e.target.value)}
          placeholder="+237 6XX XXX XXX"
          className="w-full p-2.5 border border-gray-200 dark:border-darkline rounded-lg bg-gray-50 dark:bg-darkbg text-xs"
        />
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-600 text-[10px] p-2 rounded-lg mb-3 flex items-start gap-1.5">
          <AlertCircle size={12} className="shrink-0 mt-0.5" />
          {errorMsg}
        </div>
      )}

      <button
        onClick={submit}
        disabled={loading || !amount || !phone || parseFloat(amount) > available}
        className="w-full bg-accent text-white font-bold py-2.5 rounded-lg text-xs disabled:opacity-50"
      >
        {loading ? 'Processing...' : 'Request withdrawal'}
      </button>
    </div>
  );
      }
