import { supabase } from './supabase';
const API_BASE = String(import.meta.env.VITE_D1_API_URL ?? '').trim().replace(/\/$/, '');
let sessionToken: string | null = null;
let sessionTokenExpiresAt = 0;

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

export function setD1Token(token: string | null) { sessionToken = token; sessionTokenExpiresAt = token ? Date.now() + 900_000 : 0; }

export async function exchangeSupabaseSession(accessToken: string): Promise<string> {
  const response = await fetch(getD1ApiUrl('/api/session/exchange'), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + accessToken },
    cache: 'no-store',
  }).catch(() => { throw new Error('Unable to connect to the authentication service.'); });
  const payload = await response.json().catch(() => ({})) as { success?: boolean; token?: string; error?: string; expires_in?: number };
  if (!response.ok || !payload.token) throw new D1ApiError(payload.error || 'Unable to create your CenPaya session.', response.status);
  setD1Token(payload.token);
  sessionTokenExpiresAt = Date.now() + Math.max(60, Number(payload.expires_in) || 900) * 1000;
  return payload.token;
}

export async function refreshD1Session(force = false): Promise<string | null> {
  if (!force && getD1Token()) return sessionToken;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session?.access_token) { setD1Token(null); return null; }
    return await exchangeSupabaseSession(data.session.access_token);
  } catch {
    setD1Token(null);
    return null;
  }
}

export function getD1ApiUrl(path: string): string {
  if (!API_BASE) throw new Error('D1 API is not configured. Set VITE_D1_API_URL to the deployed D1 Worker URL.');
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function d1Request<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
  const apiUrl = getD1ApiUrl(path);
  const run = (token: string | null) => {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', 'Bearer ' + token);
    return fetch(apiUrl, { ...options, headers, credentials: 'include', cache: 'no-store' });
  };
  let response: Response;
  try {
    response = await run(getD1Token());
    if (response.status === 401) {
      const refreshed = await refreshD1Session(true);
      if (refreshed) response = await run(refreshed);
    }
  } catch {
    throw new Error('Unable to reach CenPaya services. Check your connection and D1 API configuration.');
  }
  const payload = await response.json().catch(() => ({})) as ApiResult<T>;
  if (!response.ok || payload.success === false) {
    throw new D1ApiError(payload.error || 'Request failed (' + response.status + ')', response.status);
  }
  return payload;
}

export function d1Register(input: {
  username: string; display_name: string; email: string; password: string;
  gender: string; date_of_birth: string; preferred_lang: 'en' | 'fr'; terms_accepted: true;
}) {
  return d1Request<{ user_id: string; verification_required: boolean; channel?: string; delivery_pending?: boolean }>(
    '/api/auth/register', { method: 'POST', body: JSON.stringify(input) }
  );
}

export async function d1Login(identifier: string, password: string) {
  const result = await d1Request<{ user: D1User }>('/api/auth/login', {
    method: 'POST', body: JSON.stringify({ identifier, password }),
  });
  await refreshD1Session(true); return result;
}

export async function d1VerifyOtp(user_id: string, code: string, purpose: 'verify_email' | 'verify_phone' | 'password_reset' = 'verify_email') {
  const result = await d1Request<{ user: D1User }>('/api/auth/verify', {
    method: 'POST', body: JSON.stringify({ user_id, code, purpose }),
  });
  await refreshD1Session(true); return result;
}

export function d1ResendOtp(identifier: string, purpose: 'verify_email' | 'verify_phone' = 'verify_email') {
  return d1Request<{ success: boolean; delivery_pending?: boolean }>('/api/auth/otp/resend', {
    method: 'POST', body: JSON.stringify({ identifier, purpose }),
  });
}

export function d1RequestPasswordReset(identifier: string) {
  return d1Request<{ success: boolean }>('/api/auth/password/request', {
    method: 'POST', body: JSON.stringify({ identifier }),
  });
}

export async function d1ResetPassword(identifier: string, code: string, new_password: string) {
  const result = await d1Request<{ user: D1User }>('/api/auth/password/reset', {
    method: 'POST', body: JSON.stringify({ identifier, code, new_password }),
  });
  await refreshD1Session(true); return result;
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
  try { await d1Request<{ success: boolean }>('/api/session/logout', { method: 'POST' }); }
  finally { setD1Token(null); await supabase.auth.signOut(); }
}
