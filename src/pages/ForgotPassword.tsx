import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Check } from 'lucide-react';
import { supabaseApiRequestPasswordReset } from '../lib/supabaseApi';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      await supabaseApiRequestPasswordReset(email);
      setSent(true);
      window.setTimeout(() => { window.location.href = `/verify-otp?email=${encodeURIComponent(email.trim().toLowerCase())}&purpose=password_reset&next=%2Flogin`; }, 700);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-offwhite flex items-start justify-center p-4 pt-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-5">
          <h1 className="text-xl font-black text-navy">CenPaya</h1>
          <p className="text-[10px] text-gray-500 mt-1">Reset your password</p>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-sm">
          {sent ? (
            <div className="text-center py-3">
              <div className="w-12 h-12 bg-green-100 rounded-full mx-auto flex items-center justify-center mb-3">
                <Check size={22} className="text-green-600" strokeWidth={3} />
              </div>
              <p className="text-sm font-bold text-navy mb-1">Check your email</p>
              <p className="text-[10px] text-gray-500 mb-4">
                If an account exists for <strong>{email}</strong>, a 6-digit password reset code has been sent. Enter it on the next screen to choose a new password.
              </p>
              <Link to="/login" className="inline-flex items-center gap-1 text-[10px] font-bold text-accent">
                Back to login
              </Link>
            </div>
          ) : (
            <>
              <p className="text-[10px] text-gray-500 mb-4">
                Enter your account email address. We will send a one-time password reset code if the account exists.
              </p>
              <form onSubmit={handleRequest}>
                <label className="block text-[10px] font-medium text-gray-600 mb-1">Email address</label>
                <div className="relative mb-3">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-accent bg-gray-50"
                    required
                  />
                </div>

                {errorMsg && (
                  <div className="bg-red-50 border border-red-200 text-red-600 text-[10px] p-2 rounded-lg mb-3">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-brand text-white font-bold py-2.5 rounded-lg text-xs disabled:opacity-50"
                >
                  {loading ? 'Sending...' : 'Send Reset Code'}
                </button>
              </form>
            </>
          )}

          {!sent && (
            <div className="text-center mt-3 pt-3 border-t border-gray-100">
              <Link to="/login" className="inline-flex items-center gap-1 text-[10px] font-bold text-accent">
                <ArrowLeft size={12} /> Back to login
              </Link>
            </div>
          )}
        </div>

        <p className="text-center text-[9px] text-gray-400 mt-3">
          CenPaya will never ask for your password by email.
        </p>
      </div>
    </div>
  );
                }
