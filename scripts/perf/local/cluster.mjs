// Local-only supervisor. Each stage is an independent ramp, hold, and disconnect.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { readConfig } from '../config.mjs';
import { aggregate } from './aggregate.mjs';
import { runFeedTraffic } from './feed-traffic.mjs';

function integer(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw Error('Invalid ' + name);
  return value;
}

const config = await readConfig(process.argv[2]);
if (![config.origin, config.projectOrigin].every(value => new URL(value).hostname === '127.0.0.1')) throw Error('Loopback labs only');
const usersAvailable = config.pairs.length * 2;
const stages = process.env.LOCAL_STAGES ? process.env.LOCAL_STAGES.split(',').map(Number) : config.socketStages;
if (!Array.isArray(stages) || !stages.length || stages.length > 15 || stages.some((n,i) =>
  !Number.isInteger(n) || n < 2 || n % 2 || n > 10000 || n > usersAvailable || (i && n <= stages[i-1]))) {
  throw Error('LOCAL_STAGES must be increasing even counts up to 10000 within the available accounts');
}
const maxShard = integer('LOCAL_SHARD_USERS', 1000, 2, 1000);
if (maxShard % 2) throw Error('LOCAL_SHARD_USERS must be even');
const joinRate = integer('LOCAL_JOIN_RATE', 25, 1, 100);
const rate = integer('LOCAL_MESSAGE_RATE', config.messagesPerSecond ?? 10, 1, 500);
const seconds = integer('LOCAL_HOLD_SECONDS', config.holdSeconds ?? 60, 1, 600);
const feedRate = integer('LOCAL_FEED_RPS', 0, 0, 200);
const p95 = integer('LOCAL_DELIVERY_P95_MS', config.deliveryP95Ms ?? 2000, 1, 60000);
const maxGenerators = 32;
if (stages.some(n => Math.ceil(n/maxShard) > maxGenerators || rate < Math.ceil(n/maxShard) ||
    rate > 50 * Math.ceil(n/maxShard))) throw Error('Use 1–50 messages/s per generator and at most 32 generators');
const runner = fileURLToPath(new URL('../realtime-capacity.mjs', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'ybperf-shards-'));
const children = new Set();
let interrupted = false;

function stopChildren() {
  for (const child of children) child.kill('SIGTERM');
}
function interrupt() {
  interrupted = true;
  stopChildren();
}
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);

async function runStage(users) {
  const shards = Math.ceil(users / maxShard);
  const ready = [];
  const results = [];
  let stop = false;
  let failed = false;
  let feed;
  let nextPair = 0;
  let permits = Promise.resolve();
  let lastPermit = -Infinity;
  const shardTasks = [];
  for (let index = 0; index < shards; index++) {
    const count = Math.floor(users / 2 / shards) + Number(index < (users / 2) % shards);
    const pairs = config.pairs.slice(nextPair, nextPair + count).map(pair => ({
      conversation: pair.conversation,
      accounts: pair.accounts.map(({id, cookie, otherConversations}) => ({id, cookie, otherConversations})),
    }));
    nextPair += count;
    const path = join(dir, 'stage-' + users + '-shard-' + index + '.json');
    await writeFile(path, JSON.stringify({
      environment: config.environment, origin: config.origin, projectOrigin: config.projectOrigin, publicKey: config.publicKey,
      pairs, socketStages: [2*count], accountsPerSecond: 100, holdSeconds: seconds, deliveryP95Ms: p95,
      messagesPerSecond: Math.floor(rate / shards) + Number(index < rate % shards),
    }), {mode: 0o600});
    if (interrupted || failed) break;
    const child = fork(runner, [path], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: { YEBAAM_LOCAL_BARRIER: '1' }, execArgv: [] });
    children.add(child);
    let output = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.resume();
    child.on('message', msg => {
      if (stop || !child.connected) return;
      if (msg.event === 'permit') {
        // Serialize admissions across all generators, including the first account of each shard.
        permits = permits.then(async () => {
          const remaining = Math.ceil(1000 / joinRate - (performance.now() - lastPermit));
          if (remaining > 0) await delay(remaining);
          if (stop || !child.connected) return;
          lastPermit = performance.now();
          child.send({ id: msg.id });
        }).catch(() => { failed = true; stopChildren(); });
      }
      if (msg.event === 'ready') {
        ready.push({child, id: msg.id});
        if (ready.length === shards) {
          const startAt = Date.now() + 1000;
          if (feedRate) feed = runFeedTraffic(config, users, startAt, seconds, feedRate, () => failed || interrupted);
          for (const peer of ready) if (peer.child.connected) peer.child.send({ id: peer.id, startAt });
        }
      }
    });
    shardTasks.push(once(child, 'close').then(([code]) => {
      children.delete(child);
      try { results[index] = JSON.parse(output.trim()); } catch { results[index] = { ok: false, phase: 'generator' }; }
      if (code !== 0 || !results[index].ok) {
        failed = true;
        // Before every generator reaches the barrier, peers cannot make progress.
        // Once a hold was measured, let peers finish and retain the global failure histogram.
        if (!results[index].window) { stop = true; stopChildren(); }
      }
    }));
  }
  try {
    await Promise.all(shardTasks);
  } finally {
    stop = true;
    await permits;
  }
  if (interrupted || results.length !== shards || results.some(row => !row.window)) {
    // Preserve complete, non-secret per-worker diagnostics on a failed stage.
    return { timestamp: new Date().toISOString(), users, ok: false, shardResults: results };
  }
  const summary = aggregate(results, users);
  if (feed) {
    summary.feed = await feed;
    if (!summary.feed.ok) summary.ok = false;
  }
  if (failed) summary.ok = false;
  return summary;
}

try {
  for (const users of stages) {
    const summary = await runStage(users);
    console.log(JSON.stringify(summary));
    if (!summary.ok || interrupted) { process.exitCode = 1; break; }
  }
} finally {
  stopChildren();
  await rm(dir, { recursive: true, force: true });
}
