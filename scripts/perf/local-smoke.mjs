// Exercises the collectors against loopback only, including real Chrome image decoding and video playback.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { stagingOrigin } from './staging-session.mjs';

const exec = promisify(execFile);
const require = createRequire(import.meta.url);
const { WebSocketServer } = createRequire(require.resolve('puppeteer-core'))('ws');
const config = {
  environment: 'staging', imagePost: randomUUID(), videoPost: randomUUID(), imageId: 'testImage', videoUid: 'testVideo',
  stages: [2], rounds: 3, socketStages: [2], holdSeconds: 2, messagesPerSecond: 2, publicKey: 'fixture',
  pairs: [{ conversation: randomUUID(), accounts: [{ id: randomUUID() }, { id: randomUUID() }] }],
};
const pair = config.pairs[0];
const streams = new Set();
const sockets = new Map();
let identityMismatch = false;
let returnWrongIssuer = false;
let omitRoomUpdates = false;
const activeTokens = new Map();

function userToken(id, issuer) {
  return 'fixture.' + Buffer.from(JSON.stringify({ iss: issuer + '/auth/v1', sub: id, exp: Math.ceil(Date.now()/1000) + 120 })).toString('base64url') + '.fixture';
}

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const id = activeTokens.get(req.headers.cookie);
  const send = (type, body) => { res.writeHead(200, { 'Content-Type': type }); res.end(body); };
  const html = body => send('text/html', body);
  const json = body => send('application/json', JSON.stringify(body));
  if (path === '/api/auth/me') {
    if (!id) { res.writeHead(401); res.end(); return; }
    return json({ user: { id: identityMismatch ? 'wrong' : id }, accessToken: userToken(id, returnWrongIssuer ? 'https://other.example' : config.origin) });
  }
  if (path.includes(config.imagePost)) return html('<img src="/testImage.svg">');
  if (path.includes(config.videoPost)) {
    return html(`<button onclick="this.outerHTML='<iframe src=/player/testVideo></iframe>'"><img src="/testVideo.svg"></button>`);
  }
  if (path.startsWith('/player/')) {
    return html(`<video muted autoplay></video><script>
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      let n = 0;
      setInterval(() => { ctx.fillStyle = n++ % 2 ? 'red' : 'blue'; ctx.fillRect(0, 0, 10, 10); }, 50);
      document.querySelector('video').srcObject = canvas.captureStream(20);
    </script>`);
  }
  if (path.endsWith('.svg')) return send('image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>');
  if (path.startsWith('/chat/')) {
    return html(`<textarea inputmode="text" disabled></textarea><p></p><script>
      fetch('/api/conversations/${pair.conversation}/messages');
      const source = new EventSource('/events');
      source.onopen = () => document.querySelector('textarea').disabled = false;
      source.onmessage = event => document.querySelector('p').textContent = event.data;
    </script>`);
  }
  if (path === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write(': ready\n\n');
    streams.add(res);
    req.on('close', () => streams.delete(res));
    return;
  }
  if (path.endsWith('/messages') && req.method === 'GET') return json({ success: true, data: [] });
  if (path.endsWith('/messages') && req.method === 'POST' && id) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks));
    const record = { conversation_id: pair.conversation, id: body.clientMessageId, sender_id: id };
    for (const stream of streams) stream.write('data: ' + body.content + '\n\n');
    for (const [ws, topics] of sockets) for (const topic of topics) {
      ws.send(JSON.stringify({ event: 'postgres_changes', topic, payload: { data: { type: 'INSERT', record } } }));
    }
    return json({ success: true, data: { id: record.id, senderId: id } });
  }
  res.writeHead(404); res.end();
});
const wsServer = new WebSocketServer({ server });
wsServer.on('connection', ws => {
  ws.on('message', buf => {
    const frame = JSON.parse(buf);
    const payload = { status: 'ok' };
    if (frame.event === 'phx_join') {
      const topics = sockets.get(ws) ?? [];
      if (frame.payload.config.postgres_changes.some(change => change.table === 'messages' && change.event === 'INSERT')) {
        topics.push(frame.topic);
      }
      sockets.set(ws, topics);
      payload.response = { postgres_changes: frame.payload.config.postgres_changes.filter(row => !omitRoomUpdates || row.table !== 'messages' || row.event !== 'UPDATE') };
    }
    ws.send(JSON.stringify({ event: 'phx_reply', ref: frame.ref, topic: frame.topic, payload }));
    if (frame.event === 'phx_join') ws.send(JSON.stringify({ event: 'system', topic: frame.topic,
      payload: { status: 'ok', extension: 'postgres_changes' } }));
  });
  ws.on('close', () => sockets.delete(ws));
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
config.origin = 'http://127.0.0.1:' + server.address().port;
config.projectOrigin = config.origin;
const dir = await mkdtemp(join(tmpdir(), 'yb-perf-'));
const manifest = join(dir, 'staging.json');
try {
  for (const account of pair.accounts) {
    const access_token = userToken(account.id, config.origin);
    const value = 'base64-' + Buffer.from(JSON.stringify({ access_token })).toString('base64url');
    const first = 'sb-127-auth-token.0=' + value.slice(0, 12);
    const second = 'sb-127-auth-token.1=' + value.slice(12);
    activeTokens.set(first + '; ' + second, account.id);
    account.cookie = 'unrelated=excluded; ' + first + '; ' + second;
  }
  await writeFile(manifest, JSON.stringify(config), { mode: 0o600 });
  for (const name of ['browser-capacity', 'realtime-capacity']) {
    const args = [new URL(name + '.mjs', import.meta.url).pathname, manifest];
    const run = () => exec(process.execPath, args);
    const { stdout } = await run();
    console.log(stdout.trim());
    const row = JSON.parse(stdout);
    assert.equal(row.ok, true);
    assert.equal(row.delivered ?? row.summary.chatDelivered.samples, row.rounds ?? 4);
    if (name === 'realtime-capacity') {
      assert.equal(row.channels, 8);
      omitRoomUpdates = true;
      await assert.rejects(run, { code: 1 });
      omitRoomUpdates = false;
    }
    identityMismatch = true;
    await assert.rejects(run, { code: 1 });
    identityMismatch = false;
    returnWrongIssuer = true;
    await assert.rejects(run, { code: 1 });
    returnWrongIssuer = false;
  }
  for (const host of ['https://www.yebaam.com', 'https://yebaam.com', 'https://hwppwxavvamnljfcanje.supabase.co']) {
    assert.throws(() => stagingOrigin(host));
  }
  console.log('Validated both collectors, recipient delivery, identity, issuer and production-host checks on loopback.');
} finally {
  for (const ws of sockets.keys()) ws.terminate();
  wsServer.close();
  server.closeAllConnections();
  server.close();
  await rm(dir, { recursive: true });
}
