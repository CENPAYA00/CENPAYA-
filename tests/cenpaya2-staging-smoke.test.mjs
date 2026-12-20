import test from 'node:test';
import assert from 'node:assert/strict';

const base = process.env.CENPAYA_STAGING_URL;
if (!base) throw new Error('CENPAYA_STAGING_URL is required; production is never used as a fallback');
const url = new URL(base);
assert.equal(url.protocol, 'https:', 'Staging must use HTTPS');
assert.ok(url.hostname, 'Staging host is required');
if (/^(cenpaya\.pages\.dev|cenpaya\.com|www\.cenpaya\.com)$/i.test(url.hostname)) throw new Error('Refusing to run against known production host');

async function check(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(new URL(path, url), { method: 'GET', redirect: 'manual', signal: controller.signal });
    assert.ok(response.status >= 200 && response.status < 400, `${path} returned HTTP ${response.status}`);
    return response;
  } finally { clearTimeout(timer); }
}

test('staging Home shell is reachable', async () => { await check('/home'); });
test('staging video screen is reachable', async () => { await check('/reels'); });
test('staging login screen is reachable', async () => { await check('/login'); });
// SPA HTML responses are only reachability checks, not proof React rendered or auth worked.
// Do not test private profile pages with invented IDs or perform financial writes.
