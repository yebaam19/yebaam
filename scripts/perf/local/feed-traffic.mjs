import { setTimeout as delay } from 'node:timers/promises';

// Independent visibility check for the two graphs in feed-scale.sql.
function friends(viewer, author) {
  const low = Math.min(viewer, author);
  const high = Math.max(viewer, author);
  if (low <= 3) return high > 3 && high <= 3 + [0, 1, 50, 500][low];
  return high - low <= 10 || 99997 - (high - low) <= 10;
}

export function eligible(post, viewer, suggestions) {
  const author = Number(post.author.username?.match(/^actor-(\d+)$/)?.[1]);
  if (!Number.isInteger(author) || author < 1 || author > 100000) return false;
  const own = viewer === author;
  const friend = !own && friends(viewer, author);
  if (suggestions) {
    const clubmate = (viewer <= 50000 && author <= 50000) || viewer % 777 === author % 777;
    return !own && !friend && !clubmate && !post.businessId && post.privacy.value === 'public';
  }
  if (post.businessId ? viewer > 3 : !own && !friend) return false;
  return own || post.privacy.value === 'public' || (friend && post.privacy.value === 'friends');
}

function summary(times) {
  times.sort((a, b) => a - b);
  const at = q => times[Math.ceil(q * times.length) - 1] ?? null;
  return { count: times.length, p50Ms: at(.50), p95Ms: at(.95), p99Ms: at(.99) };
}

export async function runFeedTraffic(config, users, startAt, seconds, rate, stopped) {
  if (new URL(config.origin).hostname !== '127.0.0.1') throw Error('Local feed lab only');
  const accounts = config.pairs.flatMap(pair => pair.accounts);
  const actors = new Map(accounts.map(a => a.id).sort().map((id, i) => [id, i + 1]));
  const timeline = [];
  const suggestions = [];
  const pending = new Set();
  let failures = 0;
  let skipped = 0;
  let invalidPages = 0;

  async function read(i) {
    const suggested = i % 3 === 2;
    const index = suggested ? Math.floor(i / 3) : i - Math.floor(i / 3);
    const account = accounts[index % users];
    const path = suggested ? '/api/posts?scope=suggestions&limit=10' : '/api/posts/timeline';
    const begin = performance.now();
    const response = await fetch(config.origin + path, {
      headers: { cookie: account.cookie }, redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    if (!response.ok || !response.headers.get('cache-control')?.includes('private')) throw Error('Invalid response');
    const body = await response.json();
    const posts = suggested ? body.data : body.posts;
    const viewer = actors.get(account.id);
    if (!Array.isArray(posts) || posts.length !== (suggested ? 10 : 20) ||
        new Set(posts.map(p => p.id)).size !== posts.length || !posts.every(p => eligible(p, viewer, suggested)) ||
        (!suggested && !body.reactionsLoaded)) {
      invalidPages++;
      return;
    }
    const times = suggested ? suggestions : timeline;
    times.push(Math.ceil(performance.now() - begin));
  }

  for (let i = 0; i < seconds * rate; i++) {
    const target = startAt + i * 1000 / rate;
    if (Date.now() < target) await delay(target - Date.now());
    if (failures || invalidPages || stopped()) break;
    if (pending.size >= 100 || Date.now() - target >= 100) { skipped++; continue; }
    const task = read(i).catch(() => { failures++; }).finally(() => pending.delete(task));
    pending.add(task);
  }
  await Promise.all(pending);
  const pages = summary(timeline);
  const discovery = summary(suggestions);
  const ok = timeline.length + suggestions.length === seconds * rate &&
    [pages, discovery].every(s => s.count > 0 && s.p95Ms < 500 && s.p99Ms < 1500);
  return { rate, timeline: pages, suggestions: discovery, failures, skipped, invalidPages, ok };
}
