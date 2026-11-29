import { useEffect, useState } from 'react';
import { getD1ApiUrl } from '../lib/d1Api';

const MESSAGES: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled.',
  invalid_state: 'Google sign-in expired. Please try again.',
  sign_in_failed: 'Google sign-in failed. Please try again.',
};

/** Starts the D1 Worker's Google OAuth flow. The Worker verifies Google, creates or finds the account, sets the session cookie and redirects back here. */
export default function GoogleSignInButton({ label = 'Continue with Google' }: { label?: string }) {
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('google_error');
      if (code) {
        setError(MESSAGES[code] || 'Google sign-in failed. Please try again.');
        params.delete('google_error');
        const qs = params.toString();
        window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
      }
    } catch { /* ignore */ }
  }, []);

  const start = () => {
    setError('');
    try {
      window.location.assign(getD1ApiUrl(`/api/auth/google/start?return_to=${encodeURIComponent(window.location.origin)}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google sign-in is not available.');
    }
  };

  return (
    <div className="mt-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 h-px bg-gray-200 dark:bg-darkline" />
        <span className="text-[11px] text-gray-400">or</span>
        <div className="flex-1 h-px bg-gray-200 dark:bg-darkline" />
      </div>
      <button
        type="button"
        onClick={start}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkbg text-gray-800 dark:text-gray-100 text-sm font-bold"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/>
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
          <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/>
          <path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
        </svg>
        {label}
      </button>
      {error && <p className="text-xs text-red-600 text-center mt-2">{error}</p>}
    </div>
  );
}
