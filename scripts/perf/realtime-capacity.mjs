import { randomUUID } from 'node:crypto';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { readConfig } from './config.mjs';
import { requestJson } from './staging-session.mjs';
import { join } from './staging-socket.mjs';

const coordinator = process.send && process.env.YEBAAM_LOCAL_BARRIER === '1' ? await import('./local/barrier.mjs') : null;
const config = await readConfig(process.argv[2]);
const stages = config.socketStages ?? [2];
const seconds = config.holdSeconds ?? 30;
const rate = config.messagesPerSecond ?? 1;
const accountsPerSecond = config.accountsPerSecond ?? 8;
const p95 = config.deliveryP95Ms ?? 2000;
if (!Number.isInteger(accountsPerSecond) || accountsPerSecond < 1 || accountsPerSecond > 100 || !Array.isArray(stages) || !stages.length || stages.length > 12 ||
    stages.some((n, i) => !Number.isInteger(n) || n < 2 || n % 2 || n > config.pairs.length * 2 || n > 1000 ||
      (i > 0 && n <= stages[i - 1])) || !Number.isInteger(seconds) || seconds < 1 || seconds > 600 ||
    !Number.isInteger(rate) || rate < 1 || rate > 50 || !Number.isFinite(p95) || p95 <= 0 || !config.publicKey) {
  throw new Error('Invalid socket load profile');
}

const sessions = [];
let disconnects = 0;
let opened = 0;
let attempted = 0;
let phase = 'join';
const eventLoop = monitorEventLoopDelay({ resolution: 10 });
eventLoop.enable();
const bucketBoundsMs = [10, 25, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000];
function histogram(values) {
  const counts = Array(bucketBoundsMs.length + 1).fill(0);
  for (const value of values) {
    const i = bucketBoundsMs.findIndex(bound => value <= bound);
    counts[i === -1 ? bucketBoundsMs.length : i]++;
  }
  return counts;
}

try {
  for (const users of stages) {
    phase = 'join';
    const start = performance.now();
    while (sessions.length < users / 2) {
      if (disconnects) throw new Error('Connection lost');
      const pair = config.pairs[sessions.length];
      const sockets = [];
      sessions.push({ ...pair, sockets });
      for (const account of pair.accounts) {
        if (coordinator) await coordinator.joinPermit();
        const joinStart = performance.now();
        sockets.push(await join(config, account, pair.conversation, () => { disconnects++; }));
        opened++;
        await delay(Math.max(0, 1000 / accountsPerSecond - (performance.now() - joinStart)));
      }
    }
    const channels = sessions.reduce((total, pair) => total + pair.sockets.reduce((n, socket) => n + socket.channelCount, 0), 0);
    const rampMs = Math.round(performance.now() - start);
    phase = 'hold';
    const latencies = [];
    const confirmations = [];
    const pending = new Set();
    let failed = 0;
    let timeouts = 0;
    let late = 0;
    const synchronized = coordinator && await coordinator.holdBarrier();
    const holdStart = synchronized?.monotonicStart ?? performance.now();
    eventLoop.reset();
    const cpuStart = process.cpuUsage();
    for (let i = 0; i < seconds * rate; i++) {
      const scheduled = holdStart + i * 1000 / rate;
      const remaining = scheduled - performance.now();
      if (remaining > 0) await delay(remaining);
      if (disconnects || failed) break;
      // Dropped slots distinguish generator saturation from backend latency.
      if (performance.now() - scheduled >= 1000 / rate || pending.size >= 100) { late++; continue; }
      const pair = sessions[i % sessions.length];
      const sender = Math.floor(i / sessions.length) % 2;
      const account = pair.accounts[sender];
      const id = randomUUID();
      const t0 = performance.now();
      attempted++;
      const delivery = pair.sockets[1 - sender].expect(id);
      const post = requestJson(config, '/api/conversations/' + pair.conversation + '/messages', account,
        { clientMessageId: id, content: 'YEBAAM-perf-' + id }).then(response => {
        if (response.data?.id !== id || response.data.senderId !== account.id) throw new Error('Invalid confirmation');
        confirmations.push(Math.round(performance.now() - t0));
      });
      const operation = Promise.all([delivery, post]).then(([arrival]) => {
        if (arrival.sender !== account.id) throw new Error('Delivery mismatch');
        latencies.push(Math.round(arrival.at - t0));
      }).catch(err => {
        failed++;
        if (err.message === 'Delivery timed out') timeouts++;
      }).finally(() => pending.delete(operation));
      pending.add(operation);
    }
    if (!failed && !disconnects) await delay(Math.max(0, holdStart + seconds * 1000 - performance.now()));
    const heldUntil = Date.now();
    await Promise.all(pending);
    latencies.sort((a,b) => a-b);
    const percentile = n => latencies[Math.ceil(n * latencies.length)-1] ?? null;
    const ok = !disconnects && !failed && !late && latencies.length === seconds * rate && percentile(.95) <= p95;
    const cpu = process.cpuUsage(cpuStart);
    const generator = { rssMiB: Math.round(process.memoryUsage().rss / 1048576), eventLoopP99Ms: Math.round(eventLoop.percentile(99) / 1e6),
      cpuMs: Math.round((cpu.user + cpu.system) / 1000) };
    console.log(JSON.stringify({ timestamp: new Date().toISOString(), users, channels, rampMs, seconds,
      ...(synchronized && { window: { scheduledStart: synchronized.startAt, actualStart: synchronized.actualStartAt, heldUntil } }),
      messagesPerSecond: rate,
      delivered: latencies.length, failed, timeouts, disconnects, skippedSlots: late, p50Ms: percentile(.5), p95Ms: percentile(.95),
      p99Ms: percentile(.99), bucketBoundsMs, bucketCounts: histogram(latencies),
      confirmed: confirmations.length, httpBucketCounts: histogram(confirmations), generator, ok }));
    if (!ok) { process.exitCode = 1; break; }
  }
} catch (e) {
  // Only controlled HTTP statuses are safe for a shareable report.
  console.log(JSON.stringify({ phase, opened, attempted, disconnects, ok: false, httpError: /^HTTP \d{3}$/.test(e.message) ? e.message : null }));
  process.exitCode = 1;
} finally {
  // The IPC listener would otherwise keep a finished generator alive.
  if (coordinator && process.connected) { process.removeAllListeners('disconnect'); process.disconnect(); }
  eventLoop.disable();
  for (const session of sessions) for (const socket of session.sockets) socket.close();
}
