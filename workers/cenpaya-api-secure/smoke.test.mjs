import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';

test('retired D1 utility endpoint fails closed', async () => {
  const response = await worker.fetch(new Request('https://legacy.example/api/marketplace_listings'), {});
  assert.equal(response.status, 410);
  assert.match(response.headers.get('Cache-Control') || '', /no-store/);
  const body = await response.json();
  assert.equal(body.code, 'LEGACY_API_RETIRED');
});
