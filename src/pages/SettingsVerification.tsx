import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { supabaseGetCurrentUser, supabaseApiRequest, supabaseUpdateProfile, supabaseGetPhoneVerificationEligibility, type PhoneSmsEligibility } from '../lib/supabaseApi';
import Select from '../components/Select';

type Country = { country_code: string; name: string; phone_prefix: string | null; status: string };

export default function SettingsVerification() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [phone, setPhone] = useState('');
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  const [selectedCountry, setSelectedCountry] = useState('CM');
  const [sendingSms, setSendingSms] = useState(false);
  const [smsEligibility, setSmsEligibility] = useState<PhoneSmsEligibility | null>(null);
  const [eligibilityError, setEligibilityError] = useState('');

  useEffect(() => {
    Promise.all([supabaseGetCurrentUser(), supabaseApiRequest<{ data: Country[] }>('/api/countries')])
      .then(async ([me, countryResult]) => {
        setEmail(me.user.email || '');
        setIsEmailVerified(!!me.user.email_verified);
        setPhone(me.user.phone || '');
        setIsPhoneVerified(!!me.user.phone_verified);
        const available = countryResult.data || [];
        setCountries(available);
        if (me.user.country_iso) setSelectedCountry(me.user.country_iso);
        else if (available.length && !available.some(c => c.country_code === 'CM')) setSelectedCountry(available[0].country_code);
        try {
          setSmsEligibility(await supabaseGetPhoneVerificationEligibility());
        } catch (error) {
          setEligibilityError(error instanceof Error ? error.message : 'SMS eligibility could not be checked.');
        }
      })
      .catch(() => navigate('/login', { replace: true }))
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleSendCode = async () => {
    if (!phone.trim()) return alert('Enter a phone number first.');
    const prefix = countries.find(c => c.country_code === selectedCountry)?.phone_prefix || '';
    const enteredPhone = phone.trim().replace(/[^0-9+]/g, '');
    const fullPhone = enteredPhone.startsWith('+') ? enteredPhone : `${prefix}${enteredPhone.replace(/^0+/, '')}`;
    setSendingSms(true);
    try {
      await supabaseUpdateProfile({ phone: fullPhone, country_iso: selectedCountry });
      const { user } = await supabaseGetCurrentUser();
      navigate(`/verify-otp?identifier=${encodeURIComponent(fullPhone)}&user_id=${encodeURIComponent(user.id)}&purpose=verify_phone&next=${encodeURIComponent('/settings/verification')}`);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not send verification code.');
    } finally { setSendingSms(false); }
  };

  if (loading) return <div className="p-4 text-center text-xs">Loading...</div>;

  return (
    <div className="px-3 py-3 pb-24">
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate(-1)} className="text-brand cursor-pointer"><ArrowLeft size={18} /></button>
        <h1 className="text-base font-bold text-navy dark:text-white">Verification</h1>
      </div>
      <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm p-4 mb-3">
        <div className="flex items-center gap-2 mb-2"><Mail size={16} className="text-gray-500" /><p className="text-[12px] font-bold text-navy dark:text-white">Email</p></div>
        <p className="text-[11px] text-gray-600 dark:text-gray-300">{email}</p>
        <p className={`text-[10px] font-bold mt-1 ${isEmailVerified ? 'text-green-500' : 'text-yellow-500'}`}>{isEmailVerified ? 'Verified' : 'Not verified'}</p>
      </div>
      <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm p-4">
        <div className="flex items-center gap-2 mb-2"><Phone size={16} className="text-gray-500" /><p className="text-[12px] font-bold text-navy dark:text-white">Phone</p></div>
        <div className="rounded-xl bg-gray-50 dark:bg-darkbg p-3 mb-3 text-[10px] text-gray-600 dark:text-gray-300 space-y-1.5">
          <p className="font-bold text-navy dark:text-white">SMS unlocks when at least one condition is met:</p>
          <p className={smsEligibility?.membership?.ok ? 'text-green-600' : ''}>{smsEligibility?.membership?.ok ? '✓' : '•'} Active paid subscription</p>
          <p className={smsEligibility?.marketplace_trust_rating_badge?.ok ? 'text-green-600' : ''}>{smsEligibility?.marketplace_trust_rating_badge?.ok ? '✓' : '•'} Marketplace Trust Rating Badge</p>
          <div className={smsEligibility?.one_year_active?.ok ? 'text-green-600' : ''}>
            <p>{smsEligibility?.one_year_active?.ok ? '✓' : '•'} 52 consecutive weeks of meaningful activity</p>
            {smsEligibility?.one_year_active && <p className="pl-4 mt-1 text-[9px] text-gray-500">{smsEligibility.one_year_active.account_age_days || 0} of 365 account days · {smsEligibility.one_year_active.weeks_with_activity || 0} of 52 completed weeks have qualifying activity. Every week must contain a meaningful action.</p>}
          </div>
          {eligibilityError && <p className="text-red-500">{eligibilityError}</p>}
          {!eligibilityError && smsEligibility && !smsEligibility.enabled && <p className="text-amber-600">SMS verification is temporarily disabled globally by the Owner or Super Admin.</p>}
          {!eligibilityError && smsEligibility?.available && <p className="text-green-600 font-bold">SMS verification unlocked.</p>}
          {!eligibilityError && smsEligibility && !smsEligibility.unlocked && <p>SMS verification is locked until you meet at least one condition above.</p>}
        </div>
        <div className="space-y-2 mb-3">
          <Select label="Country Code" value={selectedCountry} onChange={setSelectedCountry}
            options={countries.map(c => ({ value: c.country_code, label: `${c.name} (${c.phone_prefix || ''})` }))} />
          <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="6XX XXX XXX"
            className="w-full p-2.5 border border-gray-200 dark:border-darkline rounded-lg bg-gray-50 dark:bg-darkbg text-xs" />
        </div>
        {!isPhoneVerified ? (
          <button onClick={handleSendCode} disabled={sendingSms || !phone.trim() || countries.length === 0 || !smsEligibility?.available}
            className="w-full bg-accent text-white font-bold py-2.5 rounded-xl text-[12px] disabled:opacity-50">
            {sendingSms ? 'Sending...' : smsEligibility?.available ? 'Send code' : 'SMS locked'}
          </button>
        ) : <div className="text-center text-green-500 text-[11px] font-bold py-2">Phone verified</div>}
      </div>
    </div>
  );
}
