import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

import { verifiedSession } from './staging-session.mjs';

export async function join(config, account, conversation, onFailure) {
  const session = await verifiedSession(config, account);
  const project = new URL(config.projectOrigin);
  const endpoint = new URL('/realtime/v1/websocket', project);
  endpoint.protocol = project.protocol === 'http:' ? 'ws:' : 'wss:';
  endpoint.searchParams.set('apikey', config.publicKey);
  endpoint.searchParams.set('vsn', '1.0.0');
  const socket = new WebSocket(endpoint);
  const topic = 'realtime:chat:conv:' + conversation + ':' + randomUUID();
  const inbox = 'realtime:chat:user:' + account.id;
  const inserts = inbox + ':messages:' + randomUUID();
  const roomFilter = 'conversation_id=eq.' + conversation;
  const rooms = [conversation, ...(account.otherConversations ?? [])].sort();
  const userChanges = table => ['UPDATE', 'INSERT'].map(event => ({
    schema: 'public', table, event, filter: 'user_id=eq.' + account.id,
  }));
  const channels = [
    { topic, changes: [{ schema: 'public', table: 'messages', event: 'UPDATE', filter: roomFilter }] },
    { topic: inserts, changes: [{ schema: 'public', table: 'messages', event: 'INSERT',
      filter: 'conversation_id=in.(' + rooms.join(',') + ')' }] },
    { topic: inbox + ':reads:' + randomUUID(), changes: userChanges('conversation_participants') },
    { topic: inbox + ':clears:' + randomUUID(), changes: userChanges('conversation_clears') },
  ];
  const joining = new Map();
  const awaitingReplication = new Set(channels.map(channel => channel.topic));
  const pending = new Map();
  let closed = false;
  let joined = false;
  let lastHeartbeat;
  let seq = 0;
  const send = (channel, event, payload, ref) => socket.send(JSON.stringify({ topic: channel, event, payload, ref }));
  const ack = Promise.withResolvers();
  function fail() {
    if (closed) return;
    onFailure();
    ack.reject(new Error('Subscription failed'));
    close();
  }
  const heartbeat = setInterval(() => {
    if (!joined) return;
    if (lastHeartbeat) return fail();
    lastHeartbeat = String(++seq);
    send('phoenix', 'heartbeat', {}, lastHeartbeat);
  }, 20000);
  const timeout = setTimeout(fail, 10000);
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    clearTimeout(timeout);
    for (const item of pending.values()) item.reject(new Error('Subscription closed'));
    socket.close();
  }
  socket.addEventListener('open', () => {
    for (const channel of channels) {
      const ref = String(++seq);
      joining.set(ref, channel);
      send(channel.topic, 'phx_join', {
        access_token: session.accessToken,
        config: { private: false, broadcast: { ack: false, self: false }, presence: { enabled: false, key: '' },
          postgres_changes: channel.changes },
      }, ref);
    }
  });
  socket.addEventListener('error', fail);
  socket.addEventListener('close', fail);
  socket.addEventListener('message', event => {
    try {
      const msg = JSON.parse(event.data);
      const { payload } = msg;
      if (msg.event === 'phx_reply' && joining.has(msg.ref)) {
        const channel = joining.get(msg.ref);
        const accepted = payload.response?.postgres_changes;
        if (msg.topic !== channel.topic || payload.status !== 'ok' || !Array.isArray(accepted) ||
            !channel.changes.every(binding => accepted.some(row =>
              binding.schema === row.schema && binding.table === row.table &&
              binding.event === row.event && (binding.filter ?? '') === (row.filter ?? '')))) return fail();
        joining.delete(msg.ref);

      } else if (msg.event === 'system' && payload.status === 'ok' && payload.extension === 'postgres_changes') {
        awaitingReplication.delete(msg.topic);
      } else if (msg.event === 'phx_reply' && msg.topic === 'phoenix' && msg.ref === lastHeartbeat && payload.status === 'ok') {
        lastHeartbeat = null;
      } else if (msg.event === 'phx_error' || msg.event === 'phx_close' ||
          (msg.event === 'system' && payload.status !== 'ok')) {
        fail();
      } else if (msg.topic === inserts && msg.event === 'postgres_changes' && payload.data.type === 'INSERT') {
        const row = payload.data.record;
        if (row.conversation_id === conversation) pending.get(row.id)?.resolve({ sender: row.sender_id, at: performance.now() });
      }
      if (!joined && !joining.size && !awaitingReplication.size) {
        joined = true;
        clearTimeout(timeout);
        ack.resolve();
      }
    } catch {
      fail();
    }
  });
  await ack.promise;
  return { close, channelCount: channels.length, expect(id) {
    if (closed) throw new Error('Subscription closed');
    const item = Promise.withResolvers();
    pending.set(id, item);
    const timer = setTimeout(() => item.reject(new Error('Delivery timed out')), 10000);
    return item.promise.finally(() => { clearTimeout(timer); pending.delete(id); });
  } };
}
