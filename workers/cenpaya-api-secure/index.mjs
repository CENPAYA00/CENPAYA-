// Server-only CenPaya utility API.
// This Worker is intentionally separate from the browser-facing D1 and Supabase Workers.
// Never expose API_SERVICE_TOKEN to a browser or VITE_* environment variable.

const D1_TABLES = new Set([
  'posts', 'post_media', 'post_reactions', 'post_comments', 'comment_reactions',
  'post_shares', 'post_bookmarks', 'hashtags', 'post_hashtags',
  'content_collections', 'collection_posts', 'communities', 'community_members',
  'marketplace_categories', 'marketplace_listings', 'marketplace_listing_media',
  'marketplace_favorites',
]);

const TABLE_KEYS = {
  post_reactions: ['post_id', 'user_id'],
  post_bookmarks: ['user_id', 'post_id'],
  post_hashtags: ['post_id', 'hashtag_id'],
  community_members: ['community_id', 'user_id'],
  collection_posts: ['collection_id', 'post_id'],
  marketplace_favorites: ['user_id', 'listing_id'],
};

const MAX_BODY_BYTES = 256 * 1024;
const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
const columnCache = new Map();
const encoder = new TextEncoder();

async function safeEqual(a, b) {
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const x = new Uint8Array(left);
  const y = new Uint8Array(right);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function corsHeaders(env, request) {
  const headers = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Max-Age': '86400',
  };
  const origin = request.headers.get('Origin');
  if (origin && env.ALLOWED_ORIGIN && origin === env.ALLOWED_ORIGIN) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function json(env, request, payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders(env, request),
    },
  });
}

async function isAuthorized(env, request) {
  const expected = typeof env.API_SERVICE_TOKEN === 'string' ? env.API_SERVICE_TOKEN : '';
  if (expected.length < 32) return false;
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return false;
  const supplied = header.slice(7);
  return supplied.length > 0 && await safeEqual(supplied, expected);
}

async function readLimitedBody(request, maxBytes) {
  if (!request.body) return { bytes: new Uint8Array() };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { error: 'payload too large', status: 413 };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}

async function readJson(request) {
  const raw = await readLimitedBody(request, MAX_BODY_BYTES);
  if (raw.error) return raw;
  try {
    const value = JSON.parse(new TextDecoder().decode(raw.bytes));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { error: 'body must be an object', status: 400 };
    }
    return { value };
  } catch {
    return { error: 'invalid JSON', status: 400 };
  }
}

async function columnsOf(env, table) {
  if (columnCache.has(table)) return columnCache.get(table);
  const result = await env.DB.prepare(`SELECT name FROM pragma_table_info('${table}')`).all();
  const columns = new Set((result.results || []).map((row) => row.name));
  columnCache.set(table, columns);
  return columns;
}

async function handleD1(env, request, table, id, searchParams) {
  const db = env.DB;
  const columns = await columnsOf(env, table);
  const keys = TABLE_KEYS[table] || ['id'];
  const method = request.method;
  let body;

  if (method === 'POST' || method === 'PUT') {
    const parsed = await readJson(request);
    if (parsed.error) return json(env, request, { error: parsed.error }, parsed.status);
    body = parsed.value;
    for (const key of Object.keys(body)) {
      if (!columns.has(key)) return json(env, request, { error: 'unknown column' }, 400);
    }
    if (Object.keys(body).length === 0) return json(env, request, { error: 'empty body' }, 400);
  }

  const idParts = id ? id.split(',') : [];
  if (id && idParts.length !== keys.length) {
    return json(env, request, { error: 'invalid id' }, 400);
  }

  if (method === 'GET') {
    if (id) {
      const row = await db.prepare(
        `SELECT * FROM ${table} WHERE ${keys.map((key) => `${key} = ?`).join(' AND ')}`,
      ).bind(...idParts).first();
      return row
        ? json(env, request, row)
        : json(env, request, { error: 'not found' }, 404);
    }

    const limit = Math.min(Math.max(Number.parseInt(searchParams.get('limit') || '50', 10) || 50, 1), 200);
    const offset = Math.max(Number.parseInt(searchParams.get('offset') || '0', 10) || 0, 0);
    const where = [];
    const values = [];

    for (const [key, value] of searchParams.entries()) {
      if (['limit', 'offset', 'order'].includes(key)) continue;
      if (!columns.has(key)) return json(env, request, { error: 'unknown filter' }, 400);
      where.push(`${key} = ?`);
      values.push(value);
    }

    let sql = `SELECT * FROM ${table}`;
    if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
    if (searchParams.has('order')) {
      const [column, direction] = searchParams.get('order').split('.');
      if (!columns.has(column)) return json(env, request, { error: 'unknown order column' }, 400);
      sql += ` ORDER BY ${column} ${direction === 'desc' ? 'DESC' : 'ASC'}`;
    }
    sql += ' LIMIT ? OFFSET ?';
    const result = await db.prepare(sql).bind(...values, limit, offset).all();
    return json(env, request, { data: result.results || [], count: (result.results || []).length });
  }

  if (method === 'POST') {
    const names = Object.keys(body);
    const result = await db.prepare(
      `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
    ).bind(...Object.values(body)).run();
    return json(env, request, { success: true, meta: result.meta }, 201);
  }

  if (method === 'PUT') {
    if (!id) return json(env, request, { error: 'id required' }, 400);
    const names = Object.keys(body).filter((key) => !keys.includes(key));
    if (!names.length) return json(env, request, { error: 'nothing to update' }, 400);
    const result = await db.prepare(
      `UPDATE ${table} SET ${names.map((name) => `${name} = ?`).join(', ')} WHERE ${keys.map((key) => `${key} = ?`).join(' AND ')}`,
    ).bind(...names.map((name) => body[name]), ...idParts).run();
    return json(env, request, { success: true, meta: result.meta });
  }

  if (method === 'DELETE') {
    if (!id) return json(env, request, { error: 'id required' }, 400);
    const result = await db.prepare(
      `DELETE FROM ${table} WHERE ${keys.map((key) => `${key} = ?`).join(' AND ')}`,
    ).bind(...idParts).run();
    return json(env, request, { success: true, meta: result.meta });
  }

  return json(env, request, { error: 'method not allowed' }, 405);
}

async function handleMedia(env, request, key, searchParams, authorized) {
  const safeKey = key && !key.includes('..') && !key.startsWith('/') ? key : '';
  if (request.method !== 'GET' && !authorized) return json(env, request, { error: 'unauthorized' }, 401);
  if (request.method === 'GET' && !authorized && !safeKey.startsWith('public/')) {
    return json(env, request, { error: 'unauthorized' }, 401);
  }

  const bucket = env.MEDIA_BUCKET;
  if (!bucket) return json(env, request, { error: 'media not configured' }, 503);

  if (request.method === 'GET') {
    if (!safeKey) {
      if (!authorized) return json(env, request, { error: 'unauthorized' }, 401);
      const limit = Math.min(Math.max(Number.parseInt(searchParams.get('limit') || '100', 10) || 100, 1), 1000);
      const result = await bucket.list({ limit, prefix: searchParams.get('prefix') || undefined });
      return json(env, request, {
        objects: result.objects.map((object) => ({
          key: object.key,
          size: object.size,
          uploaded: object.uploaded,
        })),
        truncated: result.truncated,
      });
    }

    const object = await bucket.get(safeKey);
    if (!object) return json(env, request, { error: 'not found' }, 404);
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('ETag', object.httpEtag);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cache-Control', safeKey.startsWith('public/') ? 'public, max-age=3600' : 'private, no-store');
    return new Response(object.body, { headers });
  }

  if (!authorized) return json(env, request, { error: 'unauthorized' }, 401);
  if (!safeKey) return json(env, request, { error: 'key required' }, 400);

  if (request.method === 'POST' || request.method === 'PUT') {
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_MEDIA_BYTES) return json(env, request, { error: 'file too large' }, 413);
    const uploaded = await readLimitedBody(request, MAX_MEDIA_BYTES);
    if (uploaded.error) return json(env, request, { error: 'file too large' }, 413);
    const object = await bucket.put(safeKey, uploaded.bytes, {
      httpMetadata: { contentType: request.headers.get('content-type') || 'application/octet-stream' },
    });
    return json(env, request, { success: true, key: safeKey, size: object.size }, 201);
  }

  if (request.method === 'DELETE') {
    await bucket.delete(safeKey);
    return json(env, request, { success: true });
  }

  return json(env, request, { error: 'method not allowed' }, 405);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/' || path === '/api') {
      return json(env, request, { status: 'ok', service: 'cenpaya-server-api', version: '1.0.0' });
    }

    const authorized = await isAuthorized(env, request);
    if (path === '/api/media' || path.startsWith('/api/media/')) {
      let key = '';
      try {
        key = decodeURIComponent(path.slice('/api/media'.length).replace(/^\//, ''));
      } catch {
        return json(env, request, { error: 'invalid media key' }, 400);
      }
      return handleMedia(env, request, key, url.searchParams, authorized);
    }

    if (!authorized) return json(env, request, { error: 'unauthorized' }, 401);
    if (path === '/api/tables') return json(env, request, { d1: [...D1_TABLES] });

    const match = path.match(/^\/api\/([a-z_]+)(?:\/(.+))?$/);
    if (!match) return json(env, request, { error: 'not found' }, 404);
    const table = match[1];
    if (!D1_TABLES.has(table)) return json(env, request, { error: 'unknown table' }, 404);

    let id;
    try {
      id = match[2] ? decodeURIComponent(match[2]) : undefined;
    } catch {
      return json(env, request, { error: 'invalid id' }, 400);
    }

    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(request.method)) {
      return json(env, request, { error: 'method not allowed' }, 405);
    }

    try {
      return await handleD1(env, request, table, id, url.searchParams);
    } catch (error) {
      console.error('server api request failed', error instanceof Error ? error.message : 'unknown error');
      return json(env, request, { error: 'request failed' }, 500);
    }
  },
};
