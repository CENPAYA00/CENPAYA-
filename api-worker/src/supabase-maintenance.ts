// Runs from the Worker's scheduled (cron) handler.
// 1) Clears Cloudflare KV cache keys listed in Supabase's cache_invalidation_outbox.
// 2) Deletes R2 files listed in Supabase's media_deletion_queue (expired disappearing messages).
// Both quietly do nothing when their binding or the service key is not configured.

interface KvLike { delete(key: string): Promise<void> }
interface R2Like { delete(keys: string | string[]): Promise<void> }
export interface MaintenanceEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CACHE?: KvLike;
  MEDIA_BUCKET?: R2Like;
}

async function rpc<T>(env: MaintenanceEnv, name: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status}`);
  return (await res.json()) as T;
}

const ready = (env: MaintenanceEnv) => Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);

export async function drainCacheInvalidations(env: MaintenanceEnv, limit = 200): Promise<number> {
  if (!ready(env) || !env.CACHE) return 0;
  const rows = await rpc<Array<{ id: number; cache_key: string }>>(env, "claim_cache_invalidations", { p_limit: limit });
  if (!rows.length) return 0;
  const done: number[] = [];
  for (const r of rows) {
    try { await env.CACHE.delete(r.cache_key); done.push(r.id); } catch { /* left unacked: re-claimed after 2 minutes */ }
  }
  if (done.length) await rpc(env, "ack_cache_invalidations", { p_ids: done });
  return done.length;
}

export async function purgeMediaQueue(env: MaintenanceEnv, limit = 100): Promise<number> {
  if (!ready(env) || !env.MEDIA_BUCKET) return 0;
  const rows = await rpc<Array<{ id: number; r2_object_key: string }>>(env, "claim_media_deletions", { p_limit: limit });
  if (!rows.length) return 0;
  const done: number[] = [];
  for (const r of rows) {
    try { await env.MEDIA_BUCKET.delete(r.r2_object_key); done.push(r.id); } catch { /* retried next run, up to 8 attempts */ }
  }
  if (done.length) await rpc(env, "ack_media_deletions", { p_ids: done });
  return done.length;
}

export async function runSupabaseMaintenance(env: MaintenanceEnv): Promise<void> {
  const expireCampaigns = async () => {
    if (!ready(env)) return;
    await rpc<number>(env, "expire_boost_campaigns", {});
  };
  const results = await Promise.allSettled([drainCacheInvalidations(env), purgeMediaQueue(env), expireCampaigns()]);
  for (const r of results) if (r.status === "rejected") console.error("supabase_maintenance_failed", String(r.reason));
}
