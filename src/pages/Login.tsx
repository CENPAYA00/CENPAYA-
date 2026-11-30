import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabaseAuth, authConfigError } from '../lib/supabaseAuth';
import GoogleSignInButton from '../components/GoogleSignInButton';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const configError = authConfigError();

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      try {
        const { data, error } = await supabaseAuth.auth.getSession();
        if (error) throw error;
        if (active && data.session) navigate('/home', { replace: true });
      } catch (error) {
        if (active) setErrorMsg(error instanceof Error ? error.message : 'Unable to check your session.');
      }
    };
    void checkSession();

    const { data: { subscription } } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
      if (active && session) navigate('/home', { replace: true });
    });
    const params = new URLSearchParams(location.search);
    if (params.get('confirmed') === 'true') setNotice('Your email has been confirmed. You can now log in.');
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [navigate, location.search]);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg('');
    setNotice('');
    if (configError) {
      setErrorMsg(configError);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabaseAuth.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      if (!data.session) throw new Error('Login succeeded but no session was returned. Please try again.');
      navigate('/home', { replace: true });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to log in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[100dvh] bg-offwhite dark:bg-darkbg flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <header className="text-center mb-6">
          <h1 className="text-3xl font-black text-navy dark:text-white">CenPaya</h1>
          <p className="text-sm text-gray-500 mt-1">Buy. Sell. Grow. Africa's marketplace.</p>
        </header>
        <section className="bg-white dark:bg-darkcard p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-darkline">
          <h2 className="text-xl font-bold text-navy dark:text-white mb-1">Welcome back</h2>
          <p className="text-sm text-gray-500 mb-6">Log in to your CenPaya account.</p>

          {notice && <div role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</div>}
          {configError && <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{configError}</div>}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Email address</label>
              <input id="login-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required className="w-full p-3 border border-gray-200 dark:border-darkline rounded-xl text-sm bg-gray-50 dark:bg-darkbg text-navy dark:text-white focus:outline-none focus:ring-2 focus:ring-accent" />
            </div>
            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Password</label>
              <div className="relative">
                <input id="login-password" type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder="Your password" autoComplete="current-password" required className="w-full p-3 pr-16 border border-gray-200 dark:border-darkline rounded-xl text-sm bg-gray-50 dark:bg-darkbg text-navy dark:text-white focus:outline-none focus:ring-2 focus:ring-accent" />
                <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">{showPassword ? 'Hide' : 'Show'}</button>
              </div>
            </div>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-bold text-accent">Forgot password?</Link>
            </div>
            {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>}
            <button type="submit" disabled={loading || Boolean(configError)} className="w-full bg-brand text-white font-bold py-3.5 rounded-xl text-sm disabled:opacity-50">
              {loading ? 'Logging in...' : 'Log In'}
            </button>
          </form>

          <GoogleSignInButton label="Continue with Google" />

          <div className="text-center mt-5 pt-5 border-t border-gray-100 dark:border-darkline">
            <p className="text-sm text-gray-500">New to CenPaya? <Link to="/signup" className="text-accent font-bold">Create an account</Link></p>
          </div>
        </section>
        <p className="text-center text-xs text-gray-400 mt-4 leading-relaxed">
          By logging in you agree to our <Link to="/legal/terms-of-service" className="underline">Terms</Link> and <Link to="/legal/privacy-policy" className="underline">Privacy Policy</Link>.
        </p>
      </div>
    </main>
  );
}
