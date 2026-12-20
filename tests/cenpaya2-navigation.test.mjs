import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('main navigation includes Reels and excludes Create Post', () => {
  const nav = read('src/components/CenpayaMainNavigation.tsx');
  for (const path of ['/home', '/reels', '/market', '/chat', '/profile']) assert.ok(nav.includes(`'${path}'`));
  assert.ok(!nav.includes("'/create-post'"));
});

test('creator actions preserve existing destinations', () => {
  const actions = read('src/components/CreatorActions.tsx');
  for (const path of ['/create-post', '/create-listing', '/create-service', '/boosted']) assert.ok(actions.includes(`'${path}'`));
});

test('approved navigation must be mounted in Layout', () => {
  const layout = read('src/components/Layout.tsx');
  assert.match(layout, /<CenpayaMainNavigation\b/);
  assert.doesNotMatch(layout, /aria-label="Create a post"/);
});

test('creator actions must be mounted on Profile', () => {
  assert.match(read('src/pages/Profile.tsx'), /<CreatorActions\s*\/>/);
});

test('sidebar retains create post and promotions management, not standalone Boost', () => {
  const sidebar = read('src/components/Sidebar.tsx');
  assert.match(sidebar, /label="Create Post"/);
  assert.match(sidebar, /label="My Promotions"/);
  assert.doesNotMatch(sidebar, /label="Boost"/);
});
