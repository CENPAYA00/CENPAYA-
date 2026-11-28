import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';

const TOKEN = 'test-token-that-is-at-least-32-characters-long';
const calls = [];
const bucketCalls = [];
const columns = ['id', 'title', 'seller_id', 'status', 'created_at'];

function makeStatement(sql) {
  return {
    bind: (...values) => ({
      all: async () => {
        calls.push({ sql, values });
        return { results: [{ id: 'listing-1', title: 'Test listing' }] };
      },
      first: async () => {
        calls.push({ sql, values });
        return { id: 'listing-1', title: 'Test listing' };
      },
      run: async () => {
        calls.push({ sql, values });
        return { meta: { changes: 1 } };
      },
    }),
    all: async () => ({ results: columns.map((name) => ({ name })) }),
  };
}

function makeEnv(overrides = {}) {
  return {
    API_SERVICE_TOKEN: TOKEN,
    ALLOWED_ORIGIN: 'https://app.example',
    DB: { prepare: (sql) => makeStatement(sql) },
    MEDIA_BUCKET: {
      get: async (key) => {
        bucketCalls.push(['get', key]);
        return key ? {
          body: new Blob(['public image']).stream(),
          httpEtag: '"etag"',
          writeHttpMetadata(headers) { headers.set('Content-Type', 'image/png'); },
        } : null;
      },
      put: async (key, value) => {
        bucketCalls.push(['put', key, value.byteLength]);
        return { size: value.byteLength };
      },
      delete: async (key) => bucketCalls.push(['delete', key]),
      list: async () => ({ objects: [], truncated: false }),
    },
    ...overrides,
  };
}

function request(path, options = {}) {
  return new Request('https://worker.example' + path, options);
}
function authHeaders(extra = {}) {
  return { Authorization: 'Bearer ' + TOKEN, ...extra };
}
async function call(path, options = {}, env = makeEnv()) {
  return worker.fetch(request(path, options), env);
}

test('health endpoint is available without credentials', async () => {
  const response = await call('/');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).service, 'cenpaya-server-api');
});

test('data endpoints require a valid service token', async () => {
  assert.equal((await call('/api/marketplace_listings')).status, 401);
  assert.equal((await call('/api/marketplace_listings', { headers: authHeaders({ Authorization: 'Bearer wrong' }) })).status, 401);
});

test('fails closed when service token is missing or too short', async () => {
  assert.equal((await call('/api/marketplace_listings', { headers: authHeaders() }, makeEnv({ API_SERVICE_TOKEN: '' }))).status, 401);
  assert.equal((await call('/api/marketplace_listings', { headers: authHeaders() }, makeEnv({ API_SERVICE_TOKEN: 'short' }))).status, 401);
});

test('identity, authentication, messaging and support tables are not exposed', async () => {
  for (const table of ['users', 'user_sessions', 'otp_codes', 'notification_devices', 'chat_messages', 'support_tickets', 'support_ticket_messages', 'wallets', 'transactions']) {
    assert.equal((await call('/api/' + table, { headers: authHeaders() })).status, 404, table);
  }
});

test('rejects SQL injection in filters and ordering', async () => {
  const filter = await call('/api/marketplace_listings?1%3D1%20UNION%20SELECT%20password_hash%20FROM%20users%20--=x', { headers: authHeaders() });
  const order = await call('/api/marketplace_listings?order=id%3BDROP%20TABLE%20users.asc', { headers: authHeaders() });
  assert.equal(filter.status, 400);
  assert.equal(order.status, 400);
});

test('parameterizes filter values and caps pagination', async () => {
  const response = await call('/api/marketplace_listings?title=hello&limit=9999', { headers: authHeaders() });
  assert.equal(response.status, 200);
  const last = calls.at(-1);
  assert.match(last.sql, /title = \?/);
  assert.deepEqual(last.values, ['hello', 200, 0]);
});

test('rejects unknown columns and malformed JSON', async () => {
  const unknown = await call('/api/marketplace_listings', {
    method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ admin: true }),
  });
  const invalid = await call('/api/marketplace_listings', {
    method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body: '{',
  });
  assert.equal(unknown.status, 400);
  assert.equal(invalid.status, 400);
});

test('caps D1 request bodies by bytes', async () => {
  const body = JSON.stringify({ title: 'é'.repeat(140000) });
  const response = await call('/api/marketplace_listings', {
    method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body,
  });
  assert.equal(response.status, 413);
});

test('media writes and private reads require authentication', async () => {
  assert.equal((await call('/api/media/private/file.png', { method: 'PUT', body: 'x' })).status, 401);
  assert.equal((await call('/api/media/private/file.png')).status, 401);
});

test('public media is readable but private media remains no-store', async () => {
  const publicResponse = await call('/api/media/public/image.png');
  assert.equal(publicResponse.status, 200);
  assert.match(publicResponse.headers.get('Cache-Control'), /public/);
  const privateResponse = await call('/api/media/private/image.png', { headers: authHeaders() });
  assert.equal(privateResponse.status, 200);
  assert.match(privateResponse.headers.get('Cache-Control'), /no-store/);
});

test('media uploads enforce size limit even without content-length', async () => {
  const oversized = new Uint8Array(25 * 1024 * 1024 + 1);
  const response = await call('/api/media/private/big.bin', {
    method: 'PUT', headers: authHeaders(), body: oversized,
  });
  assert.equal(response.status, 413);
});

test('CORS only reflects the configured exact origin', async () => {
  const allowed = await call('/api/marketplace_listings', {
    method: 'OPTIONS', headers: { Origin: 'https://app.example' },
  });
  const denied = await call('/api/marketplace_listings', {
    method: 'OPTIONS', headers: { Origin: 'https://evil.example' },
  });
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'https://app.example');
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
});

test('unsupported methods are rejected', async () => {
  const response = await call('/api/marketplace_listings', { method: 'PATCH', headers: authHeaders() });
  assert.equal(response.status, 405);
});
