import { getSupabaseAccessToken, refreshSupabaseSession } from './supabaseApi';

const API_BASE = String(import.meta.env.VITE_SUPABASE_WORKER_URL ?? '').trim().replace(/\/$/, '');

type ApiResult<T> = T & { success?: boolean; error?: string };

export class SupabaseWorkerError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SupabaseWorkerError';
    this.status = status;
  }
}

export function getSupabaseWorkerUrl(path: string): string {
  if (!API_BASE) {
    throw new Error('Supabase Worker is not configured. Set VITE_SUPABASE_WORKER_URL to the deployed Supabase Worker URL.');
  }
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Admin/control-plane requests are sent to the Supabase Worker.
 * The Supabase access token is verified by the receiving Worker;
 * it is never treated as a Supabase access token or database credential.
 */
export async function supabaseWorkerRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getSupabaseAccessToken() || await refreshSupabaseSession();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(getSupabaseWorkerUrl(path), {
      ...options,
      headers,
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch {
    throw new Error('Unable to reach CenPaya administrative services. Check the Supabase Worker configuration and your connection.');
  }

  const payload = await response.json().catch(() => ({})) as ApiResult<T>;
  if (!response.ok || payload.success === false) {
    throw new SupabaseWorkerError(payload.error || `Request failed (${response.status})`, response.status);
  }
  return payload;
}

const CENPAYA_API_BASE = String(import.meta.env.VITE_CENPAYA_API_URL ?? '').trim().replace(/\/$/, '');
let cenpayaSessionToken = '';
let cenpayaSessionExpiresAt = 0;

function cenpayaApiUrl(path: string): string {
  if (!CENPAYA_API_BASE) {
    throw new Error('CenPaya API is not configured. Set VITE_CENPAYA_API_URL to the deployed cenpaya-api Worker URL.');
  }
  return `${CENPAYA_API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

async function getCenpayaApiSession(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cenpayaSessionToken && cenpayaSessionExpiresAt > Date.now() + 30_000) return cenpayaSessionToken;
  const supabaseToken = getSupabaseAccessToken() || await refreshSupabaseSession();
  if (!supabaseToken) throw new Error('Please sign in to continue.');
  let response: Response;
  try {
    response = await fetch(cenpayaApiUrl('/api/session/exchange'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${supabaseToken}` },
      credentials: 'omit',
      cache: 'no-store',
    });
  } catch {
    throw new Error('Unable to reach CenPaya API services. Check the API Worker configuration and your connection.');
  }
  const payload = await response.json().catch(() => ({})) as { success?: boolean; error?: string; token?: string; expires_in?: number };
  if (!response.ok || !payload.success || !payload.token) {
    throw new SupabaseWorkerError(payload.error || `Session exchange failed (${response.status})`, response.status);
  }
  cenpayaSessionToken = payload.token;
  cenpayaSessionExpiresAt = Date.now() + Math.max(60, Number(payload.expires_in || 900)) * 1000;
  return cenpayaSessionToken;
}

/** Calls the general cenpaya-api Worker using its short-lived exchanged API session. */
export async function cenpayaApiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getCenpayaApiSession(attempt === 1);
    headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try {
      response = await fetch(cenpayaApiUrl(path), { ...options, headers, credentials: 'omit', cache: 'no-store' });
    } catch {
      throw new Error('Unable to reach CenPaya API services. Check the API Worker configuration and your connection.');
    }
    const payload = await response.json().catch(() => ({})) as ApiResult<T>;
    if (response.status === 401 && attempt === 0) {
      cenpayaSessionToken = '';
      cenpayaSessionExpiresAt = 0;
      continue;
    }
    if (!response.ok || payload.success === false) {
      throw new SupabaseWorkerError(payload.error || `Request failed (${response.status})`, response.status);
    }
    return payload;
  }
  throw new SupabaseWorkerError('Your API session could not be verified. Please sign in again.', 401);
}
