import { Env } from "./env.js";
import { bearerToken } from "./http-utils.js";
import { createUserSupabaseClient } from "./supabase.js";

export class IdentityError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "IdentityError";
  }
}

export interface AuthenticatedIdentity {
  userId: string;
  supabase: ReturnType<typeof createUserSupabaseClient>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUTH_TIMEOUT_MS = 4_000;

/** Verify the browser access token directly with Supabase Auth. */
export async function authenticateSupabaseUser(
  request: Request,
  env: Env,
  fetcher: typeof fetch = fetch,
): Promise<AuthenticatedIdentity> {
  const accessToken = bearerToken(request);
  if (!accessToken || accessToken.length < 32 || accessToken.length > 8192) {
    throw new IdentityError("unauthorized", 401);
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new IdentityError("service_unavailable", 503);
  }

  let authResponse: Response;
  try {
    authResponse = await fetcher(env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", {
      method: "GET",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + accessToken },
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
  } catch {
    throw new IdentityError("identity_service_unavailable", 503);
  }
  if (authResponse.status === 401 || authResponse.status === 403) throw new IdentityError("unauthorized", 401);
  if (!authResponse.ok) throw new IdentityError("identity_service_unavailable", 503);

  let userId = "";
  try {
    const payload = await authResponse.json() as { id?: unknown };
    if (typeof payload.id === "string") userId = payload.id;
  } catch {
    throw new IdentityError("service_unavailable", 503);
  }
  if (!UUID_RE.test(userId)) throw new IdentityError("unauthorized", 401);

  let profileResponse: Response;
  try {
    const profileUrl = new URL(env.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/users");
    profileUrl.searchParams.set("select", "id");
    profileUrl.searchParams.set("id", "eq." + userId);
    profileResponse = await fetcher(profileUrl.toString(), {
      method: "GET",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: "Bearer " + accessToken },
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
  } catch {
    throw new IdentityError("service_unavailable", 503);
  }
  if (!profileResponse.ok) throw new IdentityError("service_unavailable", 503);
  const profiles = await profileResponse.json().catch(() => null) as Array<{ id?: unknown }> | null;
  if (!Array.isArray(profiles) || !profiles.some((profile) => profile?.id === userId)) {
    throw new IdentityError("forbidden", 403);
  }

  return { userId, supabase: createUserSupabaseClient(env, accessToken) };
}
