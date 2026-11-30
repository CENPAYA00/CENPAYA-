import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, getSupabaseConfigError } from '../lib/supabase';
import { d1Me, exchangeSupabaseSession } from '../lib/d1Api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();
  const configError = getSupabaseConfigError();

  const finishLogin = async (accessToken: string) => {
    await exchangeSupabaseSession(accessToken);
    const { user } = await d1Me();
    if (user.role === 'owner' || user.role === 'super_admin') navigate('/admin', { replace: true });
    else if (user.role === 'support_agent' || user.role === 'staff_member') navigate('/staff', { replace: true });
    else if (!user.onboarding_completed) navigate('/onboarding', { replace: true });
    else navigate('/home', { replace: true });
  };

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      if (configError) return;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (data.session?.access_token) await finishLogin(data.session.access_token);
      } catch (error) {
        if (active) setErrorMsg(error instanceof Error ? error.message : 'Unable to restore your session.');
      }
    };
    void restoreSession();
    return () => { active = false; };
  }, []);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg('');
    if (configError) { setErrorMsg(configError); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      if (!data.session?.access_token) throw new Error('Supabase did not return an active session.');
      await finishLogin(data.session.access_token);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to log in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    if (configError) { setErrorMsg(configError); return; }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/login' },
    });
    if (error) {
      setErrorMsg(error.message);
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
            <div className="flex justify-end"><Link to="/forgot-password" className="text-xs font-bold text-accent">Forgot password?</Link></div>
            {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>}
            <button type="submit" disabled={loading || Boolean(configError)} className="w-full bg-brand text-white font-bold py-3.5 rounded-xl text-sm disabled:opacity-50">{loading ? 'Logging in...' : 'Log In'}</button>
          </form>
          <div className="relative my-5"><div className="border-t border-gray-100 dark:border-darkline" /><span className="absolute left-1/2 -translate-x-1/2 -top-2.5 px-3 bg-white dark:bg-darkcard text-xs text-gray-400">OR</span></div>
          <button type="button" onClick={handleGoogleLogin} disabled={loading || Boolean(configError)} className="w-full border border-gray-200 dark:border-darkline rounded-xl py-3 font-semibold text-sm text-navy dark:text-white disabled:opacity-50">Continue with Google</button>
          <div className="text-center mt-5 pt-5 border-t border-gray-100 dark:border-darkline">
            <p className="text-sm text-gray-500">New to CenPaya? <Link to="/signup" className="text-accent font-bold">Create an account</Link></p>
          </div>
        </section>
        <p className="text-center text-xs text-gray-400 mt-4 leading-relaxed">By logging in you agree to our <Link to="/legal/terms-of-service" className="underline">Terms</Link> and <Link to="/legal/privacy-policy" className="underline">Privacy Policy</Link>.</p>
      </div>
    </main>
  );
}
