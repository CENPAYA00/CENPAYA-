// API Worker maintenance jobs. The API Worker remains the current cron owner until the later Cloudflare cutover.
interface KvLike { delete(key: string): Promise<void> }
interface R2Like { delete(keys: string | string[]): Promise<void> }
export interface MaintenanceEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CACHE?: KvLike;
  MEDIA_BUCKET?: R2Like;
}
async function rpc<T>(env: MaintenanceEnv, name: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${name} failed: ${response.status}`);
  return (await response.json()) as T;
}
const ready = (env: MaintenanceEnv) => Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
export async function drainCacheInvalidations(env: MaintenanceEnv, limit = 200): Promise<number> {
  if (!ready(env) || !env.CACHE) return 0;
  const rows = await rpc<Array<{ id: number; cache_key: string }>>(env, "claim_cache_invalidations", { p_limit: limit });
  if (!rows.length) return 0;
  const done: number[] = [];
  for (const row of rows) {
    try { await env.CACHE.delete(row.cache_key); done.push(row.id); } catch { /* lease expiry retries */ }
  }
  if (done.length) await rpc(env, "ack_cache_invalidations", { p_ids: done });
  return done.length;
}
export async function purgeMediaQueue(env: MaintenanceEnv, limit = 100): Promise<number> {
  if (!ready(env) || !env.MEDIA_BUCKET) return 0;
  const rows = await rpc<Array<{ id: number; r2_object_key: string }>>(env, "claim_media_deletions", { p_limit: limit });
  if (!rows.length) return 0;
  const done: number[] = [];
  for (const row of rows) {
    try { await env.MEDIA_BUCKET.delete(row.r2_object_key); done.push(row.id); } catch { /* retry next tick */ }
  }
  if (done.length) await rpc(env, "ack_media_deletions", { p_ids: done });
  return done.length;
}
export async function expireBoostCampaigns(env: MaintenanceEnv): Promise<number> {
  if (!ready(env)) return 0;
  return rpc<number>(env, "expire_boost_campaigns", {});
}
export async function runSupabaseMaintenance(env: MaintenanceEnv): Promise<void> {
  const results = await Promise.allSettled([
    drainCacheInvalidations(env), purgeMediaQueue(env), expireBoostCampaigns(env),
  ]);
  for (const result of results) if (result.status === "rejected") {
    console.error("supabase_maintenance_failed", String(result.reason));
  }
}
