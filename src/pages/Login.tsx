import React, { useEffect, useState } from 'react';
import { supabaseAuth } from '../lib/supabaseAuth';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { useNavigate, Link } from 'react-router-dom';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  // After Google redirect or existing session, send user to the right place
  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      const { data: { session } } = await supabaseAuth.auth.getSession();
      if (!session || cancelled) return;

      // Simple routing for now – we will improve this later
      navigate('/home');
    };

    checkSession();

    // Also listen for auth changes (important after Google redirect)
    const { data: { subscription } } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
      if (session && !cancelled) {
        navigate('/home');
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const { error } = await supabaseAuth.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        if (/confirm/i.test(error.message)) {
          throw new Error('Please verify your email address before signing in.');
        }
        throw new Error(error.message || 'Invalid credentials');
      }

      navigate('/home');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to log in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-offwhite dark:bg-darkbg flex items-start justify-center p-4 pt-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-navy dark:text-white">CenPaya</h1>
          <p className="text-sm text-gray-500 mt-1">
            Buy. Sell. Grow. Africa's marketplace.
          </p>
        </div>

        <form onSubmit={handleLogin} className="bg-white dark:bg-darkcard p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-darkline">
          <h2 className="text-lg font-bold text-navy dark:text-white mb-4">Welcome back</h2>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email address"
              autoComplete="email"
              className="w-full p-3 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
              required
            />
          </div>

          <div className="mb-2">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Your password"
                autoComplete="current-password"
                className="w-full p-3 pr-16 border border-gray-200 dark:border-darkline rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-gray-50 dark:bg-darkbg text-navy dark:text-white"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500 cursor-pointer"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="flex justify-end mb-5">
            <Link to="/forgot-password" className="text-xs font-bold text-accent">Forgot password?</Link>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm p-3 rounded-xl mb-4">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand text-white font-bold py-3.5 rounded-xl text-sm disabled:opacity-50 active:scale-[0.98] transition-transform"
          >
            {loading ? 'Logging in...' : 'Log In'}
          </button>

          <GoogleSignInButton />

          <div className="text-center mt-5 pt-5 border-t border-gray-100 dark:border-darkline">
            <p className="text-sm text-gray-500">
              New to CenPaya?{' '}
              <Link to="/signup" className="text-accent font-bold">Create an account</Link>
            </p>
          </div>
        </form>

        <p className="text-center text-xs text-gray-400 mt-4 leading-relaxed">
          By logging in you agree to our{' '}
          <Link to="/legal/terms-of-service" className="underline">Terms</Link>{' '}
          and{' '}
          <Link to="/legal/privacy-policy" className="underline">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
          }
