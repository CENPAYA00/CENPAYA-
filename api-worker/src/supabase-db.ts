// Supabase-backed data layer for the API Worker.
//
// Routes keep calling `env.DB.prepare(sql).bind(...).first()/all()/run()` and `env.DB.batch([...])`.
// This module sends those statements to Supabase Postgres through two service-role-only RPC functions
// (public.api_exec / public.api_exec_batch), after translating the few SQLite-only constructs the routes use.
// Results are normalised to the shapes the routes already expect (booleans as 1/0, timestamps as ISO-Z strings,
// JSON values as strings). The service role key must only ever live in this Worker's secrets.

export interface SupabaseDbEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

type Param = unknown;
export interface RunMeta { changes: number; last_row_id: number; duration: number }
export interface QueryResult<T = Record<string, unknown>> { results: T[]; success: true; meta: RunMeta }

/** Columns stored as boolean in Postgres whose SQL the routes still write as 0 / 1. */
export const BOOLEAN_COLUMNS = new Set([
  "banned", "email_verified", "is_email_verified", "phone_verified", "is_phone_verified", "onboarding_completed", "is_premium", "is_demo", "is_active", "is_pinned",
  "is_read", "is_internal_note", "is_archived", "is_lead", "hide_from_friends", "delivery_required", "price_is_range",
  "comments_enabled", "allow_vote_change", "completed", "enabled", "reduce_motion", "data_saver", "autoplay_videos",
  "show_online_status", "allow_tagging", "show_following_posts", "show_suggested_posts", "show_shared_posts",
  "show_sensitive_content", "hide_seen_posts", "push_enabled", "email_enabled", "sms_enabled",
  "social_notifications_enabled", "comment_notifications_enabled", "follower_notifications_enabled",
  "friend_notifications_enabled", "marketing_notifications_enabled", "order_notifications_enabled",
  "marketplace_notifications_enabled", "financial_notifications_enabled", "growth_notifications_enabled", "admin_notifications_enabled",
  "chat_notifications_enabled", "mention_notifications_enabled", "security_notifications_enabled", "system_notifications_enabled",
  "dispute_indicator", "bonus_paid",
]);

const PK_FOR_REPLACE: Record<string, string> = { video_backup_jobs: "id" };

/** Finds the index of the ")" that closes the "(" at `open`, ignoring quoted text. */
function matchParen(s: string, open: number): number {
  let depth = 0, q = "";
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = ""; continue; }
    if (c === "'" || c === '"') { q = c; continue; }
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  return -1;
}

function rewriteCall(sql: string, name: string, fn: (inner: string) => string): string {
  const re = new RegExp(`\\b${name}\\s*\\(`, "gi");
  let out = "", last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(sql))) {
    const open = m.index + m[0].length - 1;
    const close = matchParen(sql, open);
    if (close < 0) break;
    out += sql.slice(last, m.index) + fn(sql.slice(open + 1, close));
    last = close + 1;
    re.lastIndex = last;
  }
  return out + sql.slice(last);
}

function interval(sign: string, n: string, unit: string): string {
  const u = unit.toLowerCase().replace(/s$/, "");
  return `(now() ${sign === "-" ? "-" : "+"} interval '${Number(n)} ${u}')`;
}

function splitTop(s: string): string[] {
  const parts: string[] = []; let depth = 0, q = "", cur = "";
  for (const c of s) {
    if (q) { cur += c; if (c === q) q = ""; continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) { parts.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** Translates the SQLite dialect used by the routes into Postgres. Exported for tests and validation. */
export function toPostgres(input: string): string {
  let sql = input.trim().replace(/;+\s*$/, "");

  // dates (these contain quoted text, so they run before string masking)
  sql = sql.replace(/strftime\(\s*'%Y-%m-%dT%H:%M:%fZ'\s*,\s*'now'\s*(?:,\s*'([+-])(\d+)\s+(\w+)'\s*)?\)/gi,
    (_m, sign, n, unit) => (sign ? interval(sign, n, unit) : "now()"));
  sql = sql.replace(/datetime\(\s*'now'\s*,\s*'start of month'\s*\)/gi, "date_trunc('month', now())");
  sql = sql.replace(/datetime\(\s*'now'\s*,\s*'([+-])(\d+)\s+(\w+)'\s*\)/gi, (_m, sign, n, unit) => interval(sign, n, unit));
  sql = sql.replace(/datetime\(\s*'now'\s*\)/gi, "now()");
  sql = sql.replace(/\bdate\(\s*'now'\s*\)/gi, "current_date");
  sql = rewriteCall(sql, "date", (inner) => `(${inner})::date`);
  sql = sql.replace(/hex\(\s*randomblob\(\s*\d+\s*\)\s*\)/gi, "upper(replace(gen_random_uuid()::text,'-',''))");
  sql = rewriteCall(sql, "json_group_array", (inner) => `COALESCE(jsonb_agg(${inner}),'[]'::jsonb)`);
  sql = sql.replace(/\bjson_object\s*\(/gi, "jsonb_build_object(");
  sql = sql.replace(/\binstr\s*\(/gi, "strpos(");
  sql = sql.replace(/\bifnull\s*\(/gi, "coalesce(");

  // INSERT OR IGNORE / REPLACE
  let tail = "";
  const ignore = /^\s*INSERT\s+OR\s+IGNORE\s+INTO/i.test(sql);
  const replace = /^\s*INSERT\s+OR\s+REPLACE\s+INTO/i.test(sql);
  if (ignore || replace) {
    sql = sql.replace(/^\s*INSERT\s+OR\s+(?:IGNORE|REPLACE)\s+INTO/i, "INSERT INTO");
    if (ignore) tail = " ON CONFLICT DO NOTHING";
    else {
      const m = /^INSERT INTO\s+(\w+)\s*\(([^)]*)\)/i.exec(sql);
      if (!m) throw new Error("INSERT OR REPLACE needs a column list");
      const cols = m[2].split(",").map((c) => c.trim());
      const pk = PK_FOR_REPLACE[m[1].toLowerCase()] ?? cols[0];
      tail = ` ON CONFLICT (${pk}) DO UPDATE SET ` + cols.filter((c) => c !== pk).map((c) => `${c}=EXCLUDED.${c}`).join(", ");
    }
  }

  // INSERT ... VALUES(...) : 0/1 literals aimed at boolean columns
  const ins = /^(INSERT INTO\s+\w+\s*\()([^)]*)(\)\s*VALUES\s*\()/i.exec(sql);
  if (ins) {
    const valsStart = ins[0].length - 1;
    const valsEnd = matchParen(sql, valsStart);
    if (valsEnd > 0) {
      const cols = ins[2].split(",").map((c) => c.trim().toLowerCase());
      const vals = splitTop(sql.slice(valsStart + 1, valsEnd)).map((v, i) =>
        BOOLEAN_COLUMNS.has(cols[i] ?? "") && /^[01]$/.test(v) ? (v === "1" ? "true" : "false") : v);
      sql = sql.slice(0, valsStart + 1) + vals.join(",") + sql.slice(valsEnd);
    }
  }

  // mask string literals so the remaining rewrites never touch text
  const lits: string[] = [];
  sql = sql.replace(/'(?:[^']|'')*'/g, (m) => { lits.push(m); return `\u0000${lits.length - 1}\u0000`; });

  sql = sql.replace(/\bLIKE\b/gi, "ILIKE");
  const names = [...BOOLEAN_COLUMNS].join("|");
  sql = sql.replace(new RegExp(`\\b((?:[a-z_]\\w*\\.)?(?:${names}))(\\s*(?:=|!=|<>)\\s*)([01])\\b(?![.\\d])`, "gi"),
    (_m, col, op, v) => `${col}${op}${v === "1" ? "true" : "false"}`);
  sql = sql.replace(new RegExp(`\\bCOALESCE\\(\\s*((?:[a-z_]\\w*\\.)?(?:${names}))\\s*,\\s*([01])\\s*\\)`, "gi"),
    (_m, col, v) => `COALESCE(${col},${v === "1" ? "true" : "false"})`);

  // placeholders: ?N -> $N, bare ? -> next number
  let next = 1;
  sql = sql.replace(/\?(\d+)?/g, (_m, n) => (n ? `$${n}` : `$${next++}`));

  sql = sql.replace(/\u0000(\d+)\u0000/g, (_m, i) => lits[Number(i)]);
  return sql + tail;
}

const ISO_PG = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:\+00(?::00)?|Z)$/;

function normalizeValue(v: unknown): unknown {
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v !== null && typeof v === "object") return JSON.stringify(v);
  if (typeof v === "string" && ISO_PG.test(v)) { const d = new Date(v.replace(" ", "T")); if (!Number.isNaN(d.getTime())) return d.toISOString(); }
  return v;
}
function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(row)) out[k] = normalizeValue(row[k]);
  return out;
}
function encodeParam(p: Param): string | null {
  if (p === null || p === undefined) return null;
  if (typeof p === "boolean") return p ? "1" : "0";
  if (typeof p === "string") return p;
  if (typeof p === "number") {
    if (!Number.isFinite(p)) throw new Error("invalid_database_parameter");
    return String(p);
  }
  if (typeof p === "bigint") return p.toString();
  if (p instanceof Date) return p.toISOString();
  const encoded = JSON.stringify(p);
  if (encoded === undefined) throw new Error("unsupported_database_parameter");
  return encoded;
}

interface RpcResult { rows: Record<string, unknown>[]; changes: number }

export class SupabasePreparedStatement {
  constructor(readonly db: SupabaseDatabase, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: Param[]): SupabasePreparedStatement { return new SupabasePreparedStatement(this.db, this.sql, params); }
  async all<T = Record<string, unknown>>(): Promise<QueryResult<T>> { return this.db.runOne<T>(this); }
  async run<T = Record<string, unknown>>(): Promise<QueryResult<T>> { return this.db.runOne<T>(this); }
  async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    const r = await this.db.runOne<Record<string, unknown>>(this);
    const row = r.results[0];
    if (!row) return null;
    return (column ? row[column] : row) as T;
  }
  async raw<T = unknown[]>(): Promise<T[]> { const r = await this.all<Record<string, unknown>>(); return r.results.map((x) => Object.values(x)) as T[]; }
  /** @internal */ payload() { return { sql: toPostgres(this.sql), params: this.params.map(encodeParam) }; }
}

function toResult<T>(r: RpcResult, started: number): QueryResult<T> {
  return { results: (r.rows || []).map(normalizeRow) as T[], success: true, meta: { changes: r.changes ?? 0, last_row_id: 0, duration: Date.now() - started } };
}

export class SupabaseDatabase {
  constructor(private readonly env: SupabaseDbEnv, private readonly fetcher: typeof fetch = fetch) {}
  prepare(sql: string): SupabasePreparedStatement { return new SupabasePreparedStatement(this, sql); }

  private async rpc<T>(name: string, body: unknown): Promise<T> {
    const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = this.env;
    if (!url || !key) throw new Error("database_unconfigured");
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await this.fetcher(`${url.replace(/\/$/, "")}/rest/v1/rpc/${name}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) return (await res.json()) as T;
        const detail = await res.text();
        if (res.status >= 500 && attempt === 0) { lastError = new Error(`database_error_${res.status}`); continue; }
        let message = detail; try { message = (JSON.parse(detail) as { message?: string }).message || detail; } catch { /* keep text */ }
        throw new Error(`database_error: ${String(message).slice(0, 300)}`);
      } catch (e) {
        lastError = e;
        if (attempt === 0 && !(e instanceof Error && e.message.startsWith("database_error"))) continue;
        throw e;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("database_unavailable");
  }

  async runOne<T>(stmt: SupabasePreparedStatement): Promise<QueryResult<T>> {
    const started = Date.now();
    const { sql, params } = stmt.payload();
    return toResult<T>(await this.rpc<RpcResult>("api_exec", { p_sql: sql, p_params: params }), started);
  }

  /** All statements run in one transaction; if any fails none are applied (same transactional guarantee as a database batch). */
  async batch<T = Record<string, unknown>>(stmts: SupabasePreparedStatement[]): Promise<QueryResult<T>[]> {
    if (!stmts.length) return [];
    const started = Date.now();
    const out = await this.rpc<RpcResult[]>("api_exec_batch", { p_stmts: stmts.map((s) => { const p = s.payload(); return { sql: p.sql, params: p.params }; }) });
    return out.map((r) => toResult<T>(r, started));
  }
}

export function createDb(env: SupabaseDbEnv, fetcher: typeof fetch = fetch): SupabaseDatabase {
  return new SupabaseDatabase(env, fetcher);
}
