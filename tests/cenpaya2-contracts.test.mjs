import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('avatar update must surface Supabase RPC failure', () => {
  const source = read('src/lib/profileApi.ts');
  assert.match(source, /supabase\.rpc\('set_my_avatar'/);
  assert.match(source, /if \(rpcErr\) throw new Error/);
  assert.doesNotMatch(source, /if \(rpcErr\)[\s\S]{0,160}return publicUrl/);
});

test('reusable frontend status has accessible loading and failure states', () => {
  const source = read('src/components/AsyncStatus.tsx');
  assert.match(source, /role="status"/);
  assert.match(source, /role="alert"/);
  assert.match(source, /onRetry/);
});

test('home still provides feed navigation and does not remove sidebar shell', () => {
  const source = read('src/pages/Home.tsx');
  assert.match(source, /\/api\/feed\?limit=/);
  assert.match(source, /setActiveTab\('videos'\)/);
});
