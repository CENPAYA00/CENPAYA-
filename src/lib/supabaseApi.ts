import { supabaseAuth, authConfigError } from './supabaseAuth';

// Supabase Auth/Postgres client and Supabase-backed API gateway.
import { supabase } from './supabase';

const API_BASE = String(import.meta.env.VITE_CENPAYA_API_URL ?? '').trim().replace(/\/$/, '');
let sessionToken: string | null = null;
let authAccessToken: string | null = null;
let exchanging: Promise<string | null> | null = null;

export type SupabaseUser = {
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

export class SupabaseApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'CenPayaApiError';
    this.status = status;
  }
}

/** Current Supabase Auth access token. */
export function getSupabaseAccessToken(): string | null {
  return authAccessToken;
}

export function setSupabaseAccessToken(token: string | null) {
  authAccessToken = token;
}

supabaseAuth.auth.onAuthStateChange((_event, session) => {
  authAccessToken = session?.access_token ?? null;
  // A new/rotated Supabase JWT must be exchanged for a fresh API session.
  sessionToken = null;
});

/** Get the current Supabase Auth JWT. The SDK handles refresh and rotation. */
export async function refreshSupabaseSession(force = false): Promise<string | null> {
  try {
    const result = force
      ? await supabaseAuth.auth.refreshSession()
      : await supabaseAuth.auth.getSession();
    if (result.error) throw result.error;
    authAccessToken = result.data.session?.access_token ?? null;
    return authAccessToken;
  } catch {
    authAccessToken = null;
    return null;
  }
}

/** Exchange the Supabase JWT for the short-lived API Worker session. */
function refreshCenPayaApiSession(forceAuthRefresh = false): Promise<string | null> {
  if (exchanging) return exchanging;
  exchanging = (async () => {
    const jwt = forceAuthRefresh
      ? await refreshSupabaseSession(true)
      : authAccessToken || await refreshSupabaseSession();
    if (!jwt) { sessionToken = null; return null; }
    if (!API_BASE) throw new Error('CenPaya API is not configured. Set VITE_CENPAYA_API_URL.');
    const response = await fetch(getCenPayaApiUrl('/api/session/exchange'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` },
      credentials: 'omit',
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({})) as { success?: boolean; token?: string; error?: string };
    if (!response.ok || !payload.success || !payload.token) {
      throw new SupabaseApiError(payload.error || `Session exchange failed (${response.status})`, response.status);
    }
    sessionToken = payload.token;
    return sessionToken;
  })().catch(() => {
    sessionToken = null;
    return null;
  }).finally(() => { exchanging = null; });
  return exchanging;
}

export function getCenPayaApiUrl(path: string): string {
  if (!API_BASE) throw new Error('CenPaya API is not configured. Set VITE_CENPAYA_API_URL to the existing Cloudflare API Worker URL.');
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/** API requests carry the current Supabase Auth access token. */
export async function supabaseApiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!headers.has('Authorization')) {
    const token = sessionToken || await refreshCenPayaApiSession();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const send = async () => {
    try {
      return await fetch(getCenPayaApiUrl(path), { ...options, headers, credentials: 'omit', cache: 'no-store' });
    } catch {
      throw new Error('Unable to reach CenPaya services. Check your connection and CenPaya API configuration.');
    }
  };
  let response = await send();
  const callerProvidedAuthorization = new Headers(options.headers).has('Authorization');
  if (response.status === 401 && !callerProvidedAuthorization) {
    sessionToken = null;
    const renewed = await refreshCenPayaApiSession(true);
    if (renewed) {
      headers.set('Authorization', `Bearer ${renewed}`);
      response = await send();
    }
  }
  const payload = await response.json().catch(() => ({})) as ApiResult<T>;
  if (!response.ok || payload.success === false) throw new SupabaseApiError(payload.error || `Request failed (${response.status})`, response.status);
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

async function startSupabaseSession(): Promise<{ user: SupabaseUser }> {
  const token = await refreshCenPayaApiSession();
  if (!token) throw new Error('We could not start your session. Please try again.');
  return supabaseGetCurrentUser();
}

export async function supabaseRegister(input: {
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

export async function supabaseLogin(identifier: string, password: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  if (!email.includes('@')) throw new Error('Please log in with your email address.');
  const { error } = await supabaseAuth.auth.signInWithPassword({ email, password });
  if (error) throw new Error(/confirm/i.test(error.message) ? 'Verify your email address before signing in.' : 'Invalid credentials');
  return startSupabaseSession();
}

export async function supabaseVerifyOtp(user_id: string, code: string, purpose: 'verify_email' | 'verify_phone' | 'password_reset' = 'verify_email') {
  requireAuth();
  if (purpose === 'verify_phone') {
    throw new Error('Phone verification must be completed through the configured Supabase phone OTP provider.');
  }
  const email = pendingEmail();
  if (!email) throw new Error('The email address is missing. Please sign up or sign in again.');
  const { error } = await supabaseAuth.auth.verifyOtp({ email, token: code.trim(), type: purpose === 'password_reset' ? 'recovery' : 'signup' });
  if (error) throw new Error('Invalid or expired code');
  return startSupabaseSession();
}

export async function supabaseResendOtp(identifier: string, purpose: 'verify_email' | 'verify_phone' = 'verify_email') {
  requireAuth();
  if (purpose === 'verify_phone') {
    throw new Error('Phone verification must be completed through the configured Supabase phone OTP provider.');
  }
  const email = (identifier || pendingEmail()).trim().toLowerCase();
  const { error } = await supabaseAuth.auth.resend({ type: 'signup', email });
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function supabaseApiRequestPasswordReset(identifier: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  rememberEmail(email);
  const { error } = await supabaseAuth.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` });
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function supabaseResetPassword(identifier: string, code: string, new_password: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  const verified = await supabaseAuth.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' });
  if (verified.error) throw new Error('Invalid or expired reset code');
  const updated = await supabaseAuth.auth.updateUser({ password: new_password });
  if (updated.error) throw new Error(updated.error.message);
  return startSupabaseSession();
}

export async function supabaseGoogleSignIn() {
  requireAuth();
  const { error } = await supabaseAuth.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/login` },
  });
  if (error) throw new Error(error.message);
}

export async function supabaseGetCurrentUser(): Promise<{ user: SupabaseUser }> {
  const { data: authData, error: authError } = await supabaseAuth.auth.getUser();
  if (authError || !authData.user) throw new Error('Your session has expired. Please sign in again.');
  const { data, error } = await supabase.from('users').select('*').eq('id', authData.user.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Your account profile is not ready yet. Please contact support.');
  const metadata = authData.user.user_metadata || {};
  return { user: {
    id: data.id,
    username: data.username,
    display_name: String(metadata.display_name || data.username || ''),
    email: data.email || authData.user.email || null,
    phone: data.phone,
    country_iso: data.country_iso,
    email_verified: Boolean(data.email_verified || data.is_email_verified || authData.user.email_confirmed_at),
    phone_verified: Boolean(data.is_phone_verified),
    role: data.role,
    onboarding_completed: Boolean(data.onboarding_completed),
  } };
}

export async function supabaseUpdateProfile(input: Record<string, unknown>) {
  const allowed = ['username','phone','country_iso','gender','date_of_birth','avatar_url','cover_url','bio','location_city','location_region','location_country','occupation','preferred_lang','onboarding_completed','momo_number','momo_provider'] as const;
  const patch: Record<string, unknown> = {};
  for (const key of allowed) if (Object.prototype.hasOwnProperty.call(input, key)) patch[key] = input[key];
  const { user } = await supabaseGetCurrentUser();
  const { error } = await supabase.from('users').update(patch as never).eq('id', user.id);
  if (error) throw new Error(error.message);
  return supabaseGetCurrentUser();
}

export async function supabaseLogout() {
  const apiToken = sessionToken;
  try {
    if (apiToken && API_BASE) {
      await fetch(getCenPayaApiUrl('/api/session/logout'), {
        method: 'POST', headers: { Authorization: `Bearer ${apiToken}` },
        credentials: 'omit', cache: 'no-store',
      }).catch(() => undefined);
    }
  } finally {
    sessionToken = null;
    authAccessToken = null;
    await supabaseAuth.auth.signOut();
    setSupabaseAccessToken(null);
  }
}


