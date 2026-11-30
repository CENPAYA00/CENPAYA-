import React, { useState } from 'react';
import { d1GoogleSignIn, d1Register } from '../lib/d1Api';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Check, X } from 'lucide-react';
import { useI18n } from '../contexts/i18n';
import DobPicker from '../components/DobPicker';

export default function Signup() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();
  const { t, lang, setLang } = useI18n();

  const handleGoogleSignup = async () => {
    setErrorMsg('');
    if (!accepted) return setErrorMsg('Please accept the Terms of Service and Privacy Policy before continuing with Google.');
    try { await d1GoogleSignIn(); }
    catch (error) { setErrorMsg(error instanceof Error ? error.message : 'Google sign-in is not available.'); }
  };

  const passwordChecks = {
    length: password.length >= 12,
    letter: /[a-zA-Z]/.test(password),
    number: /[0-9]/.test(password),
  };
  const passwordValid = passwordChecks.length && passwordChecks.letter && passwordChecks.number;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const calculateAge = (dobStr: string): number | null => {
    if (!dobStr) return null;
    const birth = new Date(dobStr);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!firstName || !lastName) return setErrorMsg('Please enter your first and last name.');
    if (!passwordValid) return setErrorMsg('Password must contain at least 12 characters, a letter and a number.');
    if (!passwordsMatch) return setErrorMsg('Passwords do not match.');
    if (!gender) return setErrorMsg('Please select your gender.');
    if (!dob) return setErrorMsg('Please select your date of birth.');

    const age = calculateAge(dob);
    if (age === null || age < 13) return setErrorMsg(t('must_be_13'));
    if (age > 120) return setErrorMsg('Please enter a valid date of birth.');
    if (!accepted) return setErrorMsg('Please accept the Terms of Service and Privacy Policy.');

    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const baseUsername = `${firstName.toLowerCase()}_${lastName.toLowerCase()}`
      .replace(/\s+/g, '')
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 22) || 'cenpaya_user';
    const suffix = Math.floor(Math.random() * 9000 + 1000).toString();
    const username = `${baseUsername}_${suffix}`.slice(0, 30);
    try {
      const result = await d1Register({
        username,
        display_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        email: cleanEmail,
        password,
        gender,
        date_of_birth: dob,
        preferred_lang: lang === 'fr' ? 'fr' : 'en',
        terms_accepted: true,
      });
      navigate(`/verify-otp?email=${encodeURIComponent(cleanEmail)}&user_id=${encodeURIComponent(result.user_id)}&purpose=verify_email`);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to create your account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-offwhite dark:bg-darkbg flex items-start justify-center p-4 pt-6 pb-12">
      <div className="w-full max-w-md">
        <div className="flex justify-end mb-4">
          <div className="inline-flex bg-white dark:bg-darkcard rounded-full shadow-sm p-1 border border-gray-200 dark:border-darkline">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-4 py-1.5 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-accent text-white' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('fr')}
              className={`px-4 py-1.5 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                lang === 'fr' ? 'bg-accent text-white' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              FR
            </button>
          </div>
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-navy dark:text-white">CenPaya</h1>
          <p className="text-sm text-gray-500 mt-1">
            Buy. Sell. Grow. Africa's marketplace.
          </p>
        </div>

        <form onSubmit={handleSignup} className="bg-white dark:bg-darkcard p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-darkline">
          <h2 className="text-lg font-bold text-navy dark:text-white mb-4">{t('create_your_account')}</h2>

          <button
            type="button"
            onClick={handleGoogleSignup}
            className="w-full flex items-center justify-center gap-3 border border-gray-200 dark:border-darkline rounded-xl py-3 text-sm font-semibold text-navy dark:text-white bg-white dark:bg-darkbg hover:bg-gray-50 dark:hover:bg-darkcard transition-colors cursor-pointer"
          >
            <svg aria-hidden="true" viewBox="0 0 48 48" className="w-5 h-5">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.01 13.22l7.98 6.19C11.91 13.72 17.47 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 37.97 46.98 31.86 46.98 24.55z"/>
              <path fill="#FBBC05" d="M9.99 28.59A14.4 14.4 0 0 1 9.2 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.58 10.78l7.41-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.18 2.3-6.53 0-12.09-4.22-14.01-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 my-5">
            <div className="h-px flex-1 bg-gray-200 dark:bg-darkline" />
            <span className="text-xs text-gray-400">OR SIGN UP WITH EMAIL</span>
            <div className="h-px flex-1 bg-gray-200 dark:bg-darkline" />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('first_name')}</label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="Samuel"
                className="w-full p-3 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('last_name')}</label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                placeholder="Senviter"
                className="w-full p-3 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
                required
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('email_address')}</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full p-3 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('gender')}</label>
              <select
                value={gender}
                onChange={e => setGender(e.target.value)}
                className="w-full p-3 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
                required
              >
                <option value="">{t('select')}</option>
                <option value="male">{t('male')}</option>
                <option value="female">{t('female')}</option>
                <option value="other">{t('other')}</option>
                <option value="prefer_not_to_say">{t('prefer_not_to_say')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('date_of_birth')}</label>
              <button
                type="button"
                onClick={() => setShowDobPicker(v => !v)}
                className={`w-full p-3 border rounded-xl text-sm text-left cursor-pointer bg-gray-50 dark:bg-darkbg ${
                  dob ? 'text-navy dark:text-white border-gray-200 dark:border-darkline'
                      : 'text-gray-400 border-gray-200 dark:border-darkline'
                }`}
              >
                {dob || 'DD/MM/YYYY'}
              </button>
            </div>
          </div>

          {showDobPicker && (
            <div className="mb-4">
              <DobPicker
                value={dob}
                onChange={setDob}
                onConfirm={() => setShowDobPicker(false)}
              />
            </div>
          )}

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('password')}</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3 pr-12 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <PasswordCheck label="At least 12 characters" ok={passwordChecks.length} />
              <PasswordCheck label={t('password_must_letter')} ok={passwordChecks.letter} />
              <PasswordCheck label={t('password_must_number')} ok={passwordChecks.number} />
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">{t('confirm_password')}</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3 pr-10 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
                required
              />
              {confirmPassword.length > 0 && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {passwordsMatch ? <Check size={16} className="text-green-500" /> : <X size={16} className="text-red-500" />}
                </div>
              )}
            </div>
          </div>

          <label className="flex items-start gap-3 mb-5 text-xs text-gray-600 dark:text-gray-400">
            <input
              type="checkbox"
              checked={accepted}
              onChange={e => setAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-accent"
            />
            <span>
              {t('i_agree_to')}{' '}
              <Link to="/legal/privacy-policy" className="text-accent underline">{t('privacy_policy')}</Link>{' '}
              {'&'}{' '}
              <Link to="/legal/terms-of-service" className="text-accent underline">{t('terms_and_conditions')}</Link>.
            </span>
          </label>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm p-3 rounded-xl mb-4">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !passwordValid || !passwordsMatch || !accepted || !gender || !dob}
            className="w-full bg-brand text-white font-bold py-3.5 rounded-xl text-sm disabled:opacity-50 active:scale-[0.98] transition-transform cursor-pointer"
          >
            {loading ? t('creating_account') : t('create_account')}
          </button>


          <div className="text-center mt-6 pt-5 border-t border-gray-100 dark:border-darkline">
            <p className="text-sm text-gray-500">
              {t('already_have_account')}{' '}
              <Link to="/" className="text-accent font-bold">{t('login')}</Link>
            </p>
          </div>
        </form>

        <p className="text-center text-xs text-gray-400 mt-4 leading-relaxed">
          {t('by_signing_up')}
        </p>
      </div>
    </div>
  );
}

function PasswordCheck({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? (
        <div className="w-4 h-4 rounded-full bg-green-100 flex items-center justify-center">
          <Check size={10} className="text-green-600" strokeWidth={3} />
        </div>
      ) : (
        <div className="w-4 h-4 rounded-full border border-gray-300"></div>
      )}
      <span className={`text-xs ${ok ? 'text-green-600 font-medium' : 'text-gray-400'}`}>{label}</span>
    </div>
  );
      }
