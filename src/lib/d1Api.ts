import { supabaseAuth, authConfigError } from './supabaseAuth';

const API_BASE = String(import.meta.env.VITE_CENPAYA_API_URL ?? '').trim().replace(/\/$/, '');
let sessionToken: string | null = null;
let sessionTokenExpiresAt = 0;
let exchanging: Promise<string | null> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

export type D1User = {
  id: string;
  username: string | null;
  display_name: string;
  email: string | null;
  phone: string | null;
  country_iso?: string | null;
  email_verified: boolean;
  phone_verified: boolean;
  role: string;
  onboarding_completed: boolean;
};

type ApiResult<T> = T & { success?: boolean; error?: string };

export class D1ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'D1ApiError';
    this.status = status;
  }
}

export function getD1Token(): string | null {
  if (sessionToken && Date.now() >= sessionTokenExpiresAt - 30_000) { sessionToken = null; sessionTokenExpiresAt = 0; }
  return sessionToken;
}

export function setD1Token(token: string | null) {
  sessionToken = token; sessionTokenExpiresAt = token ? Date.now() + 900_000 : 0;
  if (!token && refreshTimer) { clearTimeout(refreshTimer); refreshTimer = undefined; }
}

/* Prevent a previous user's in-memory D1 token surviving an account switch or sign-out. */
supabaseAuth.auth.onAuthStateChange((event: string, session: unknown) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
    setD1Token(null);
  }
});

/**
 * Supabase Auth proves the browser identity. Its access token is exchanged for a short-lived
 * D1 session token used by existing D1 APIs and the private Supabase Worker binding.
 */
export function refreshD1Session(force = false): Promise<string | null> {
  if (!force && getD1Token()) return Promise.resolve(sessionToken);
  if (exchanging) return exchanging;
  exchanging = (async () => {
    try {
      const { data } = await supabaseAuth.auth.getSession();
      const access = data.session?.access_token;
      if (!access) { setD1Token(null); return null; }
      const response = await fetch(getD1ApiUrl('/api/session/exchange'), {
        method: 'POST', headers: { Authorization: `Bearer ${access}` }, cache: 'no-store',
      });
      const payload = await response.json().catch(() => ({})) as { token?: string; expires_in?: number };
      if (!response.ok || typeof payload.token !== 'string') { setD1Token(null); return null; }
      sessionToken = payload.token;
      const seconds = Math.max(120, Number(payload.expires_in) || 900);
      sessionTokenExpiresAt = Date.now() + seconds * 1000;
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => { void refreshD1Session(true); }, (seconds - 60) * 1000);
      return sessionToken;
    } catch { setD1Token(null); return null; }
    finally { exchanging = null; }
  })();
  return exchanging;
}

export function getD1ApiUrl(path: string): string {
  if (!API_BASE) throw new Error('CenPaya API is not configured. Set VITE_CENPAYA_API_URL to the existing Cloudflare API Worker URL.');
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function d1Request<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const callerSetAuth = headers.has('Authorization');
  const token = callerSetAuth ? null : (getD1Token() || await refreshD1Session());
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const send = async () => {
    try { return await fetch(getD1ApiUrl(path), { ...options, headers, credentials: 'include', cache: 'no-store' }); }
    catch { throw new Error('Unable to reach CenPaya services. Check your connection and CenPaya API configuration.'); }
  };
  let response = await send();
  if (response.status === 401 && token && !callerSetAuth) {
    const renewed = await refreshD1Session(true);
    if (renewed) { headers.set('Authorization', `Bearer ${renewed}`); response = await send(); }
  }
  const payload = await response.json().catch(() => ({})) as ApiResult<T>;
  if (!response.ok || payload.success === false) throw new D1ApiError(payload.error || `Request failed (${response.status})`, response.status);
  return payload;
}

function requireAuth() {
  const problem = authConfigError();
  if (problem) throw new Error(problem);
}

const PENDING_EMAIL_KEY = 'cp_pending_email';
const rememberEmail = (email: string) => { try { sessionStorage.setItem(PENDING_EMAIL_KEY, email); } catch { /* ignore */ } };
const pendingEmail = (): string => {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('email') || params.get('identifier') || sessionStorage.getItem(PENDING_EMAIL_KEY) || '').trim().toLowerCase();
  } catch { return ''; }
};

async function startD1Session(): Promise<{ user: D1User }> {
  const token = await refreshD1Session(true);
  if (!token) throw new Error('We could not start your session. Please try again.');
  return d1Me();
}

export async function d1Register(input: {
  username: string; display_name: string; email: string; password: string;
  gender: string; date_of_birth: string; preferred_lang: 'en' | 'fr'; terms_accepted: true;
}) {
  requireAuth();
  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabaseAuth.auth.signUp({
    email, password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/login`,
      data: {
        username: input.username, display_name: input.display_name, gender: input.gender,
        date_of_birth: input.date_of_birth, preferred_language: input.preferred_lang,
      },
    },
  });
  if (error) throw new Error(error.message);
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('Account details already in use');
  rememberEmail(email);
  return { success: true, user_id: data.user?.id || 'pending', verification_required: !data.session, channel: 'email' as const };
}

export async function d1Login(identifier: string, password: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  if (!email.includes('@')) throw new Error('Please log in with your email address.');
  const { error } = await supabaseAuth.auth.signInWithPassword({ email, password });
  if (error) throw new Error(/confirm/i.test(error.message) ? 'Verify your email address before signing in.' : 'Invalid credentials');
  return startD1Session();
}

export async function d1VerifyOtp(user_id: string, code: string, purpose: 'verify_email' | 'verify_phone' | 'password_reset' = 'verify_email') {
  requireAuth();
  if (purpose === 'verify_phone') {
    return d1Request<{ user: D1User }>('/api/auth/verify', { method: 'POST', body: JSON.stringify({ user_id, code: code.trim(), purpose }) });
  }
  const email = pendingEmail();
  if (!email) throw new Error('The email address is missing. Please sign up or sign in again.');
  const { error } = await supabaseAuth.auth.verifyOtp({ email, token: code.trim(), type: purpose === 'password_reset' ? 'recovery' : 'signup' });
  if (error) throw new Error('Invalid or expired code');
  return startD1Session();
}

export async function d1ResendOtp(identifier: string, purpose: 'verify_email' | 'verify_phone' = 'verify_email') {
  requireAuth();
  if (purpose === 'verify_phone') {
    return d1Request<{ success: boolean }>('/api/auth/otp/resend', { method: 'POST', body: JSON.stringify({ identifier, purpose }) });
  }
  const email = (identifier || pendingEmail()).trim().toLowerCase();
  const { error } = await supabaseAuth.auth.resend({ type: 'signup', email });
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function d1RequestPasswordReset(identifier: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  rememberEmail(email);
  const { error } = await supabaseAuth.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` });
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function d1ResetPassword(identifier: string, code: string, new_password: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  const verified = await supabaseAuth.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' });
  if (verified.error) throw new Error('Invalid or expired reset code');
  const updated = await supabaseAuth.auth.updateUser({ password: new_password });
  if (updated.error) throw new Error(updated.error.message);
  return startD1Session();
}

export async function d1GoogleSignIn() {
  requireAuth();
  const { error } = await supabaseAuth.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/login` },
  });
  if (error) throw new Error(error.message);
}

export function d1Me() {
  return d1Request<{ user: D1User }>('/api/me');
}

export function d1UpdateProfile(input: Record<string, unknown>) {
  return d1Request<{ user: D1User }>('/api/me/profile', {
    method: 'PATCH', body: JSON.stringify(input),
  });
}

export async function d1Logout() {
  const token = getD1Token();
  try {
    if (token) await fetch(getD1ApiUrl('/api/session/logout'), { method: 'POST', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  } catch { /* Supabase sign-out still proceeds if the Worker is temporarily unavailable. */ }
  try { await supabaseAuth.auth.signOut(); }
  finally { setD1Token(null); }
}
