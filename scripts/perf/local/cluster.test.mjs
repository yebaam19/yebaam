import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const require = createRequire(import.meta.url);
const { WebSocketServer } = createRequire(require.resolve('puppeteer-core'))('ws');
const runner = fileURLToPath(new URL('cluster.mjs', import.meta.url));

test('coordinator admits disjoint shards, overlaps holds, merges latencies and stops on a failed join', async () => {
  const members = new Map();
  const listeners = new Map();
  const inboxes = new Map();
  const clears = [];
  const arrivals = [];
  let rejectRoom;
  const server = createServer(async (req, res) => {
    const { user, token, room } = members.get(req.headers.cookie) ?? {};
    if (!user) {res.writeHead(401); res.end(); return;}
    res.setHeader('content-type', 'application/json');
    if (req.url === '/api/auth/me') {
      arrivals.push(Date.now());
      res.end(JSON.stringify({ user: { id: user }, accessToken: token })); return;
    }
    if (req.method !== 'POST' || req.url !== '/api/conversations/' + room + '/messages') {
      res.writeHead(403); res.end('{}'); return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const id = JSON.parse(Buffer.concat(chunks)).clientMessageId;
    for (const [ws, channel] of listeners) if (channel.room === room) ws.send(JSON.stringify({
      event: 'postgres_changes', topic: channel.topic,
      payload: { data: { type: 'INSERT', record: { id, sender_id: user, conversation_id: room } } },
    }));
    res.end(JSON.stringify({ data: { id, senderId: user } }));
  });
  const websockets = new WebSocketServer({ server });
  websockets.on('connection', ws => {
    ws.on('message', bytes => {
      const frame = JSON.parse(bytes);
      const payload = { status: 'ok' };
      if (frame.event === 'phx_join') {
        const bindings = frame.payload.config.postgres_changes;
        if (bindings.some(row => row.table === 'messages' && row.event === 'INSERT')) {
          const room = inboxes.get(bindings[0].filter);
          assert.ok(room);
          listeners.set(ws, { room, topic: frame.topic });
          if (room === rejectRoom) payload.status = 'error';
        }
        if (bindings[0].table === 'conversation_clears') {
          assert.deepEqual(bindings.map(row => row.event).sort(), ['INSERT', 'UPDATE']);
          clears.push(bindings[0].filter);
        }
        payload.response = { postgres_changes: bindings };
      }
      ws.send(JSON.stringify({ event: 'phx_reply', ref: frame.ref, topic: frame.topic, payload }));
      if (frame.event === 'phx_join') ws.send(JSON.stringify({
        event: 'system', topic: frame.topic, payload: { extension: 'postgres_changes', status: 'ok' },
      }));
    });
    ws.on('close', () => listeners.delete(ws));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const dir = await mkdtemp(join(tmpdir(), 'ybperf-coordinator-test-'));
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const pairs = Array.from({ length: 2 }, () => {
      const room = randomUUID();
      const accounts = Array.from({ length: 2 }, () => {
        const user = randomUUID();
        const claims = { iss: origin + '/auth/v1', sub: user, exp: Math.ceil(Date.now()/1000) + 120 };
        const token = 'fixture.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.fixture';
        const cookie = 'sb-127-auth-token=base64-' + Buffer.from(JSON.stringify({ access_token: token })).toString('base64url');
        members.set(cookie, { user, token, room });
        const otherConversations = [randomUUID(), randomUUID()];
        inboxes.set('conversation_id=in.(' + [room, ...otherConversations].sort().join(',') + ')', room);
        return { id: user, cookie, otherConversations };
      });
      return { conversation: room, accounts };
    });
    const manifest = join(dir, 'manifest.json');
    await writeFile(manifest, JSON.stringify({ environment: 'staging', origin, projectOrigin: origin, publicKey: 'fixture', pairs, socketStages: [2,4] }), { mode: 0o600 });
    const env = { LOCAL_HOLD_SECONDS: '1', LOCAL_MESSAGE_RATE: '4', LOCAL_SHARD_USERS: '2', LOCAL_JOIN_RATE: '10' };
    const run = () => exec(process.execPath, [runner, manifest], { env, timeout: 16000 });
    const { stdout } = await run();
    const rows = stdout.trim().split('\n').map(row => JSON.parse(row));
    assert.deepEqual(rows.map(row => row.users), [2,4]);
    const last = rows[1];
    assert.equal(last.ok, true);
    assert.equal(last.channels, 16);
    assert.deepEqual(new Set(clears), new Set([...members.values()].map(({user}) => 'user_id=eq.' + user)));
    assert.equal(last.generators, 2);
    assert.equal(last.delivered, 4);
    assert.equal(last.confirmed, 4);
    assert.equal(last.httpBucketCounts.reduce((n,x) => n+x), last.confirmed);
    assert.ok(last.httpUpperBoundP95Ms > 0);
    assert.ok(last.overlapMs >= 900);
    assert.equal(last.bucketCounts.reduce((n,x) => n+x), last.delivered);
    assert.equal(last.generatorHealth.length, 2);
    assert.ok(arrivals.at(-1) - arrivals.at(-4) >= 250);
    rejectRoom = pairs[1].conversation;
    env.LOCAL_STAGES = '4';
    await assert.rejects(run, error => error.code === 1 && JSON.parse(error.stdout).ok === false);
  } finally {
    for (const ws of websockets.clients) ws.terminate();
    websockets.close(); server.closeAllConnections(); server.close();
    await rm(dir, { recursive: true });
  }
});
