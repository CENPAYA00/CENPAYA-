import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { supabaseVerifyOtp, supabaseResendOtp, supabaseUpdateProfile, supabaseResetPassword } from '../lib/supabaseApi';
import { ArrowLeft, Mail, Phone, Loader2 } from 'lucide-react';

export default function VerifyOtp() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get('email') || '';
  const identifier = params.get('identifier') || email;
  const purpose = params.get('purpose') || 'verify_email';
  const isPhone = purpose === 'verify_phone';
  const isPasswordReset = purpose === 'password_reset';
  const [newPassword, setNewPassword] = useState('');
  const next = params.get('next') || '/home';
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  const handleVerify = async () => {
    if (!identifier) return setErrorMsg(isPhone ? 'Phone number is missing.' : 'Email is missing. Please sign up again.');
    if (code.length !== 6) return setErrorMsg('Enter the 6-digit code');
    if (isPasswordReset && newPassword.length < 12) return setErrorMsg('Your new password must contain at least 12 characters.');

    setLoading(true);
    setErrorMsg('');

    try {
      if (isPasswordReset) {
        await supabaseResetPassword(identifier, code.trim(), newPassword);
        setSuccess(true);
        window.setTimeout(() => navigate('/login?password_reset=1', { replace: true }), 900);
        return;
      }
      const result = await supabaseVerifyOtp(identifier, code.trim(), isPhone ? 'verify_phone' : 'verify_email');
      if (!isPhone && (result as { login_required?: boolean })?.login_required) {
        setSuccess(true);
        window.setTimeout(() => navigate('/login?verified=1', { replace: true }), 900);
        return;
      }
      if (isPhone && next === '/home') await supabaseUpdateProfile({ onboarding_completed: true });
      setSuccess(true);
      window.setTimeout(() => navigate(next.startsWith('/') && !next.startsWith('//') ? next : '/home', { replace: true }), 800);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Invalid or expired code');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!identifier) return setErrorMsg(isPhone ? 'Phone number is missing.' : 'Email is missing.');
    setLoading(true);
    setErrorMsg('');

    try {
      await supabaseResendOtp(identifier, isPhone ? 'verify_phone' : isPasswordReset ? 'verify_password_reset' : 'verify_email');
      alert('A new verification code has been sent.');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Resend failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-offwhite dark:bg-darkbg flex flex-col p-4 pt-10">
      <button onClick={() => navigate(-1)} className="text-navy dark:text-white mb-6 w-fit">
        <ArrowLeft size={20} />
      </button>

      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-accent/15 rounded-full mx-auto flex items-center justify-center mb-4 text-accent">
          {isPhone ? <Phone size={28} /> : <Mail size={28} />}
        </div>
        <h1 className="text-xl font-black text-navy dark:text-white">{isPhone ? "Verify your phone" : isPasswordReset ? "Reset your password" : "Verify your email"}</h1>
        <p className="text-xs text-gray-500 mt-2">
          We sent a 6-digit code to <br />
          <strong className="text-navy dark:text-white">{identifier}</strong>
        </p>
      </div>

      <div className="bg-white dark:bg-darkcard rounded-2xl shadow-sm p-6 mb-4">
        {isPasswordReset && (
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="New password (12+ characters)"
            className="w-full text-sm p-3 mb-3 bg-gray-50 dark:bg-darkbg border border-gray-200 dark:border-darkline rounded-xl text-navy dark:text-white"
          />
        )}
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="000000"
          className="w-full text-center text-3xl font-black tracking-[0.5em] p-4 bg-gray-50 dark:bg-darkbg border border-gray-200 dark:border-darkline rounded-xl text-navy dark:text-white focus:outline-none focus:ring-2 focus:ring-accent"
        />

        {errorMsg && <p className="text-red-500 text-xs text-center mt-3">{errorMsg}</p>}
        {success && <p className="text-green-500 text-xs text-center mt-3">Verified! Redirecting...</p>}

        <button
          onClick={handleVerify}
          disabled={loading || code.length !== 6 || (isPasswordReset && newPassword.length < 12)}
          className="w-full bg-accent text-white font-bold py-3.5 rounded-xl text-sm mt-4 disabled:opacity-50 flex justify-center"
        >
          {loading ? <Loader2 className="animate-spin" size={18} /> : isPasswordReset ? 'Reset Password' : 'Verify Code'}
        </button>

        <div className="text-center mt-4">
          <button onClick={handleResend} disabled={loading} className="text-xs font-bold text-accent">
            Didn't get a code? Resend
          </button>
        </div>
      </div>

      <div className="text-center mt-4">
        <Link to="/login" className="text-xs font-bold text-accent">
          Back to login
        </Link>
      </div>
    </div>
  );
          }
