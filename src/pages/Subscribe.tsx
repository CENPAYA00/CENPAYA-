import { useEffect, useRef, useState } from 'react';
import { getMyWallet } from '../lib/walletBalance';
import { supabaseApiRequest, supabaseGetCurrentUser } from '../lib/supabaseApi';
import { useNavigate } from 'react-router-dom';
import { MobileMoneyMethod, METHOD_LABELS, payForSubscription } from '../utils/payForSubscription';
import { Check, X, Sparkles, Zap, Shield, Store, Crown, Wallet, Link2 } from 'lucide-react';
import { PaymentMethodLogo } from '../components/PaymentMethodLogo';

export default function Subscribe() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  // FIX: Default to MTN and Orange only
  const [methods, setMethods] = useState<MobileMoneyMethod[]>(['mtn', 'orange', 'wallet']);
  const [subscriptionFee, setSubscriptionFee] = useState(6000);
  const [selectedPlan, setSelectedPlan] = useState<'membership_monthly' | 'membership_yearly'>('membership_yearly');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const { user } = await supabaseGetCurrentUser();
      if (!user) return;
      setUserId(user.id);

      const [profileRes, walletRes, optionsRes] = await Promise.all([
        supabaseApiRequest<{ data: { is_subscribed: boolean } }>('/api/v1/me/profile').catch(() => ({ data: { is_subscribed: false } })),
        getMyWallet().then(data => ({ data })).catch(() => ({ data: null })),
        supabaseApiRequest<{ data: { plan_price?: number; currency?: string; options?: Array<{ payment_method: string }> } }>('/api/v1/subscriptions/options').catch(() => ({ data: { plan_price: 6000, currency: 'XAF', options: [] } })),
      ]);

      if (profileRes.data) setIsSubscribed(profileRes.data.is_subscribed);
      if (walletRes.data) setWalletBalance(walletRes.data.available_funds);
      setPaymentPhone(user.phone || '');
      setSubscriptionFee(Number(optionsRes.data?.plan_price) || 6000);
      
      // Keep it restricted to MTN and Orange, plus Wallet
      const methodMap: Record<string, MobileMoneyMethod> = { mtn_momo: 'mtn', orange_money: 'orange', MTN_MOMO: 'mtn', ORANGE_MONEY: 'orange' };
      const configured = (optionsRes.data?.options || []).map(option => methodMap[option.payment_method]).filter((method): method is MobileMoneyMethod => Boolean(method));
      
      const allowedMethods = [...new Set<MobileMoneyMethod>([...configured, 'mtn', 'orange', 'wallet'])].filter(m => ['mtn', 'orange', 'wallet'].includes(m));
      setMethods(allowedMethods);
    };
    load();
  }, []);

  const handleSubscribe = async (method: MobileMoneyMethod) => {
    if (!userId) return alert('Please log in.');
    setLoading(method);
    const key = idempotencyKey.current || (idempotencyKey.current = crypto.randomUUID());
    const result = await payForSubscription(method, paymentPhone, key, selectedPlan);
    
    if (!result.success) {
      alert('Error: ' + result.error);
      if (!/uncertain|already submitted/i.test(result.error || '')) idempotencyKey.current = null;
    } else if (result.paymentUrl) {
      setPendingPaymentId(result.paymentId || null);
      window.location.assign(result.paymentUrl.toString());
    } else if (result.pending) {
      setPendingPaymentId(result.paymentId || null);
      alert('Payment request sent. Approve it on your phone.');
    } else {
      idempotencyKey.current = null;
      setIsSubscribed(true);
      alert('Premium membership activated successfully.');
      navigate('/home');
    }
    setLoading(null);
  };

  if (isSubscribed) {
    return (
      <div className="px-3 py-3 pb-24">
        <div className="bg-gradient-to-br from-brand to-brand-dark p-5 rounded-2xl shadow-lg text-white text-center">
          <Crown size={30} className="mx-auto mb-2 text-accent-light" />
          <p className="text-base font-black">You're a Premium Member</p>
        </div>
        <button onClick={() => navigate('/home')} className="w-full bg-brand text-white font-bold py-2.5 rounded-lg text-xs mt-3">Back to Home</button>
      </div>
    );
  }

  return (
    <div className="px-3 py-3 pb-24">
      <h1 className="text-base font-bold text-navy dark:text-white mb-1">Upgrade to Premium</h1>
      
      <div className="bg-gradient-to-br from-brand to-brand-dark p-5 rounded-2xl shadow-lg text-white mb-3">
        <p className="text-[9px] font-bold text-accent-light uppercase tracking-widest">Premium Plan</p>
        <p className="text-2xl font-black">{subscriptionFee.toLocaleString()} <span className="text-sm">XAF</span></p>
        <p className="text-[10px] text-white/70 mt-1">{selectedPlan === 'membership_monthly' ? 'Monthly Premium · one calendar month' : 'Yearly Premium · 12 months'}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <button type="button" onClick={() => { setSelectedPlan('membership_monthly'); setSubscriptionFee(1000); idempotencyKey.current = null; }} className={`rounded-xl border p-3 text-left ${selectedPlan === 'membership_monthly' ? 'border-brand bg-brand/5' : 'border-gray-200 dark:border-darkline'}`}>
          <p className="text-xs font-bold text-navy dark:text-white">Monthly</p>
          <p className="text-sm font-black text-brand">1,000 XAF</p>
          <p className="text-[9px] text-gray-500">One calendar month</p>
        </button>
        <button type="button" onClick={() => { setSelectedPlan('membership_yearly'); setSubscriptionFee(6000); idempotencyKey.current = null; }} className={`rounded-xl border p-3 text-left ${selectedPlan === 'membership_yearly' ? 'border-brand bg-brand/5' : 'border-gray-200 dark:border-darkline'}`}>
          <p className="text-xs font-bold text-navy dark:text-white">Yearly</p>
          <p className="text-sm font-black text-brand">6,000 XAF</p>
          <p className="text-[9px] text-gray-500">12 months · save 50%</p>
        </button>
      </div>

      <div className="bg-white dark:bg-darkcard rounded-xl shadow-sm overflow-hidden mb-3">
        <p className="p-3 text-xs font-bold text-navy dark:text-white border-b border-gray-100 dark:border-darkline">Choose payment method</p>
        {methods.map((m) => {
          const logoKey = (m === 'mtn' ? 'mtn_momo' : m === 'orange' ? 'orange_money' : null) as any;
          return (
            <button key={m} onClick={() => handleSubscribe(m)} disabled={loading !== null} className="w-full flex items-center px-3 py-3 border-b border-gray-50 dark:border-darkline last:border-b-0 active:bg-gray-50 dark:active:bg-darkbg disabled:opacity-50">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {logoKey ? <PaymentMethodLogo method={logoKey} size={32} /> : <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-white"><Wallet size={16} /></div>}
                <div className="text-left min-w-0">
                  <p className="text-[12px] font-bold text-navy dark:text-white truncate">{METHOD_LABELS[m]}</p>
                  {m === 'wallet' && walletBalance > 0 && <p className="text-[9px] text-gray-500">Balance: {walletBalance.toLocaleString()} XAF</p>}
                </div>
              </div>
              <p className="w-8 text-right text-accent font-bold">{loading === m ? '…' : '→'}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
      }
