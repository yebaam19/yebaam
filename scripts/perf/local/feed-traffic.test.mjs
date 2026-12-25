import assert from 'node:assert/strict';
import test from 'node:test';
import { eligible, runFeedTraffic } from './feed-traffic.mjs';

const post = (n, privacy = 'public', businessId) => ({
  author: { username: 'actor-' + n }, privacy: { value: privacy }, businessId,
});

test('the timeline check covers both ends of the friendship ring and limits business posts', () => {
  assert.equal(eligible(post(5, 'private'), 5, false), true);
  assert.equal(eligible(post(5, 'private'), 4, false), false);
  assert.equal(eligible(post(100000, 'friends'), 4, false), true);
  assert.equal(eligible(post(4, 'friends'), 100000, false), true);
  assert.equal(eligible(post(54), 2, false), false);
  assert.equal(eligible(post(53), 2, false), true);
  assert.equal(eligible(post(2), 53, false), true);
  assert.equal(eligible(post(1000, 'public', 'shop'), 2, false), true);
  assert.equal(eligible(post(1000, 'public', 'shop'), 4, false), false);
});

test('the suggestions check excludes friends, clubmates, private content and business walls', () => {
  assert.equal(eligible(post(50000), 4, true), false);
  assert.equal(eligible(post(50001), 4, true), true);
  assert.equal(eligible(post(50002), 50001, true), false);
  assert.equal(eligible(post(50001 + 777), 50001, true), false);
  assert.equal(eligible(post(50001, 'private'), 4, true), false);
  assert.equal(eligible(post(50001, 'public', 'shop'), 4, true), false);
});

test('mixed traffic refuses remote hosts before reaching for session data', async () => {
  await assert.rejects(runFeedTraffic({ origin: 'https://example.org' }), /Local feed lab only/);
});
