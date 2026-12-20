import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('avatar update surfaces profile RPC failure', () => {
  const source = read('src/lib/profileApi.ts');
  assert.match(source, /supabase\.rpc\('set_my_avatar'/);
  assert.match(source, /if \(rpcErr\) throw new Error/);
});

test('shared async status exposes accessible loading, error, and retry', () => {
  const source = read('src/components/AsyncStatus.tsx');
  assert.match(source, /role="status"/);
  assert.match(source, /role="alert"/);
  assert.match(source, /onRetry/);
});

test('Home displays posts and retryable API errors, without video or following tabs', () => {
  const source = read('src/pages/Home.tsx');
  assert.match(source, /\/api\/feed\?limit=40&scope=for_you/);
  assert.match(source, /<AsyncStatus/);
  assert.match(source, /onRetry=/);
  assert.doesNotMatch(source, /setActiveTab\('videos'\)|setActiveFeed\('following'\)|\/api\/reels/);
});

test('video and follower/following screens retain separate routes', () => {
  const app = read('src/App.tsx');
  assert.match(app, /path="\/reels" element=\{<Reels \/>\}/);
  assert.match(app, /path="\/profile\/:id\/followers" element=\{<ProfileFollowers \/>\}/);
  assert.match(app, /path="\/profile\/:id\/following" element=\{<ProfileFollowing \/>\}/);
});
