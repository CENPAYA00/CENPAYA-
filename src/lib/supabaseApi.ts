import { supabaseAuth, authConfigError } from './supabaseAuth';

// Supabase Auth/Postgres client and Supabase-backed API gateway.
import { supabase } from './supabase';

const API_BASE = String(import.meta.env.VITE_CENPAYA_GATEWAY_URL ?? '').trim().replace(/\/$/, '');
let sessionToken: string | null = null;
let authAccessToken: string | null = null;
let exchanging: Promise<string | null> | null = null;

export type SupabaseUser = {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url?: string | null;
  cover_url?: string | null;
  bio?: string | null;
  referral_code?: string | null;
  location_city?: string | null;
  location_region?: string | null;
  email: string | null;
  phone: string | null;
  country_iso?: string | null;
  email_verified: boolean;
  phone_verified: boolean;
  is_premium: boolean;
  is_subscribed?: boolean;
  role: string;
  onboarding_completed: boolean;
};

type ApiResult<T> = T & { success?: boolean; error?: string };

export class SupabaseApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'CenPayaGatewayError';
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
function refreshCenPayaGatewaySession(forceAuthRefresh = false): Promise<string | null> {
  if (exchanging) return exchanging;
  exchanging = (async () => {
    const jwt = forceAuthRefresh
      ? await refreshSupabaseSession(true)
      : authAccessToken || await refreshSupabaseSession();
    if (!jwt) { sessionToken = null; return null; }
    
    const response = await fetch(getCenPayaGatewayUrl('/api/session/exchange'), {
      method: 'POST',
      headers: { 
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json'
      },
      credentials: 'omit',
      cache: 'no-store',
    });
    
    const payload = await response.json().catch(() => ({})) as { success?: boolean; token?: string; error?: string };
    
    if (!response.ok || !payload.success || !payload.token) {
      console.error("Session Exchange Error:", payload.error || response.status);
      throw new SupabaseApiError(payload.error || `Session exchange failed (${response.status})`, response.status);
    }
    
    sessionToken = payload.token;
    return sessionToken;
  })().catch((error) => {
    console.error("Gateway Session Error:", error);
    sessionToken = null;
    return null;
  }).finally(() => { exchanging = null; });
  return exchanging;
}

export function getCenPayaGatewayUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  // With no explicit base URL, Cloudflare Pages /api/* rewrites proxy to the Gateway.
  return API_BASE ? `${API_BASE}${normalized}` : normalized;
}

/** App routes use the gateway session; financial routes use the Supabase Auth JWT. */
export async function supabaseApiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const normalizedPath = path.split('?')[0];
  const financialRequest = (normalizedPath === '/api/v1' || normalizedPath.startsWith('/api/v1/') ||
    normalizedPath === '/api/ads' || normalizedPath.startsWith('/api/ads/')) &&
    !normalizedPath.startsWith('/api/v1/admin');
  const getRequestToken = (force = false) => financialRequest
    ? refreshSupabaseSession(force)
    : force ? refreshCenPayaGatewaySession(true) : sessionToken || refreshCenPayaGatewaySession();
  // Profile writes must not reuse an old exchanged Worker session. They often happen
  // after a long editing/upload flow, when the in-memory API session may have expired.
  const profileWrite = !financialRequest && (
    (normalizedPath === '/api/me/profile' && options.method?.toUpperCase() === 'PATCH') ||
    (normalizedPath === '/api/me/personal-details' && options.method?.toUpperCase() === 'PATCH') ||
    (normalizedPath === '/api/me/media' && options.method?.toUpperCase() === 'POST')
  );
  if (!headers.has('Authorization')) {
    const token = await getRequestToken(profileWrite);
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const send = async () => {
    try {
      return await fetch(getCenPayaGatewayUrl(path), { ...options, headers, credentials: 'omit', cache: 'no-store' });
    } catch {
      throw new Error('Unable to reach CenPaya services. Check your connection and CenPaya Gateway configuration.');
    }
  };
  let response = await send();
  const callerProvidedAuthorization = new Headers(options.headers).has('Authorization');
  if (response.status === 401 && !callerProvidedAuthorization) {
    sessionToken = null;
    const renewed = await getRequestToken(true);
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

async function authVerificationRequest<T = Record<string, unknown>>(
  path: string, body: Record<string, unknown> = {}, authenticated = false, method: 'GET' | 'POST' = 'POST',
): Promise<T> {
  const headers = new Headers(method === 'POST' ? { 'Content-Type': 'application/json' } : {});
  if (authenticated) {
    const jwt = await refreshSupabaseSession();
    if (!jwt) throw new Error('Please sign in again before verifying your phone number.');
    headers.set('Authorization', `Bearer ${jwt}`);
  }
  let response: Response;
  try {
    response = await fetch(getCenPayaGatewayUrl(path), {
      method, headers, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}), credentials: 'omit', cache: 'no-store',
    });
  } catch {
    throw new Error('Unable to reach the CenPaya Auth Worker. Please try again.');
  }
  const payload = await response.json().catch(() => ({})) as T & { error?: string; success?: boolean };
  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || `Verification request failed (${response.status})`);
  }
  return payload;
}

async function acceptAuthSession(payload: { access_token?: string; refresh_token?: string }) {
  if (payload.access_token && payload.refresh_token) {
    const { error } = await supabaseAuth.auth.setSession({
      access_token: payload.access_token, refresh_token: payload.refresh_token,
    });
    if (error) throw new Error(error.message);
  }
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
  const token = await refreshCenPayaGatewaySession();
  if (!token) throw new Error('We could not start your session. Please try again.');
  return supabaseGetCurrentUser();
}

export async function supabaseRegister(input: {
  username: string; display_name: string; email: string; password: string;
  gender: string; date_of_birth: string; preferred_lang: 'en' | 'fr'; terms_accepted: true;
  first_name?: string; last_name?: string; referral_code?: string | null;
}) {
  requireAuth();
  const email = input.email.trim().toLowerCase();
  const data = await authVerificationRequest<{ user?: { id?: string; identities?: unknown[] }; access_token?: string; refresh_token?: string }>(
    '/api/auth/verification/email/signup',
    { email, password: input.password, data: {
      username: input.username, display_name: input.display_name, gender: input.gender,
      first_name: input.first_name, last_name: input.last_name, referral_code: input.referral_code,
      date_of_birth: input.date_of_birth, preferred_language: input.preferred_lang,
    } },
  );
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('Account details already in use');
  rememberEmail(email);
  await acceptAuthSession(data);
  return { success: true, user_id: data.user?.id || 'pending', verification_required: !data.access_token, channel: 'email' as const };
}

export async function supabaseLogin(identifier: string, password: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  if (!email.includes('@')) throw new Error('Please log in with your email address.');
  const { error } = await supabaseAuth.auth.signInWithPassword({ email, password });
  if (error) throw new Error(/confirm/i.test(error.message) ? 'Verify your email address before signing in.' : 'Invalid credentials');
  return startSupabaseSession();
}

export async function supabaseVerifyOtp(identifier: string, code: string, purpose: 'verify_email' | 'verify_phone' = 'verify_email') {
  requireAuth();
  if (purpose === 'verify_phone') return supabaseVerifyPhoneOtp(identifier, code);
  const email = (identifier || pendingEmail()).trim().toLowerCase();
  if (!email) throw new Error('The email address is missing. Please sign up or sign in again.');
  return authVerificationRequest<{ success: boolean; email_verified: boolean; login_required: boolean }>(
    '/api/auth/verification/email/verify', { email, token: code.trim() },
  );
}

export async function supabaseStartPhoneVerification(phone: string) {
  requireAuth();
  const normalized = phone.trim();
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error('Use an international phone number, for example +2376XXXXXXXX');
  return authVerificationRequest<{ success: boolean; verification_required: boolean }>(
    '/api/auth/verification/phone/send', { phone: normalized }, true,
  );
}

export async function supabaseVerifyPhoneOtp(phone: string, code: string) {
  requireAuth();
  const payload = await authVerificationRequest<{ access_token?: string; refresh_token?: string; phone_verified?: boolean }>(
    '/api/auth/verification/phone/verify', { phone: phone.trim(), token: code.trim() }, true,
  );
  await acceptAuthSession(payload);
  return supabaseGetCurrentUser();
}

export async function supabaseResendOtp(identifier: string, purpose: 'verify_email' | 'verify_phone' | 'verify_password_reset' = 'verify_email') {
  requireAuth();
  if (purpose === 'verify_phone') return supabaseStartPhoneVerification(identifier);
  const email = (identifier || pendingEmail()).trim().toLowerCase();
  if (!email) throw new Error('The email address is missing.');
  await authVerificationRequest<{ success: boolean }>(
    purpose === 'verify_password_reset' ? '/api/auth/verification/password/reset/resend' : '/api/auth/verification/email/resend',
    { email },
  );
  return { success: true };
}

export async function supabaseApiRequestPasswordReset(identifier: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  rememberEmail(email);
  await authVerificationRequest<{ success: boolean }>(
    '/api/auth/verification/password/reset/send', { email },
  );
  return { success: true };
}

export async function supabaseResetPassword(identifier: string, code: string, new_password: string) {
  requireAuth();
  const email = identifier.trim().toLowerCase();
  return authVerificationRequest<{ success: boolean; password_reset: boolean; login_required: boolean }>(
    '/api/auth/verification/password/reset/verify', { email, token: code.trim(), new_password },
  );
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
    display_name: String(metadata.display_name || data.display_name || data.username || ''),
    avatar_url: data.avatar_url || null,
    cover_url: data.cover_url || null,
    bio: data.bio || null,
    referral_code: data.referral_code || null,
    location_city: data.location_city || data.city || null,
    location_region: data.location_region || data.region || null,
    email: data.email || authData.user.email || null,
    phone: data.phone,
    country_iso: data.country_iso,
    email_verified: Boolean(data.email_verified || data.is_email_verified || authData.user.email_confirmed_at),
    phone_verified: Boolean(data.is_phone_verified),
    is_premium: Boolean(data.is_premium),
    is_subscribed: Boolean(data.is_premium),
    role: data.role,
    onboarding_completed: Boolean(data.onboarding_completed),
  } };
}

export async function supabaseUpdateProfile(input: Record<string, unknown>) {
  const requestedPhone = Object.prototype.hasOwnProperty.call(input, 'phone')
    ? String(input.phone ?? '').replace(/[^0-9+]/g, '') : '';
  if (Object.prototype.hasOwnProperty.call(input, 'phone')) {
    if (!requestedPhone) throw new Error('Enter a valid phone number before requesting verification.');
    await supabaseStartPhoneVerification(requestedPhone);
  }

  const aliases: Record<string, string> = {
    country_code: 'country_code',
    preferred_language: 'preferred_language',
  };
  const allowed = [
    'username', 'display_name', 'bio', 'country_iso', 'country_code', 'gender',
    'date_of_birth', 'location_city', 'location_region', 'location_country',
    'occupation', 'preferred_lang', 'preferred_language', 'onboarding_completed',
    'profile_visibility',
  ];
  const patch: Record<string, unknown> = {};
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(input, key)) patch[aliases[key] || key] = input[key];
  }

  if (Object.keys(patch).length) {
    await supabaseApiRequest('/api/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }
  const current = await supabaseGetCurrentUser();
  return { ...current, verification_required: Boolean(requestedPhone), verification_channel: requestedPhone ? 'sms' as const : null };
}

export async function supabaseLogout() {
  const apiToken = sessionToken;
  try {
    if (apiToken) {
      await fetch(getCenPayaGatewayUrl('/api/session/logout'), {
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


