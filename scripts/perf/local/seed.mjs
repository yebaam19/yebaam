import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { uuid } from '../config.mjs';

const origin = 'http://127.0.0.1:54321';
const app = 'http://127.0.0.1:3431';
const admin = process.env.SERVICE_ROLE_KEY;
const anon = process.env.ANON_KEY;
const container = process.argv[2];
if (!anon || !admin || !/^supabase_db_ybperf[a-zA-Z0-9]+$/.test(container)) throw Error('Expected disposable local lab and its status keys');
const manifestPath = 'manifest.json';
const prior = existsSync(manifestPath) && JSON.parse(readFileSync(manifestPath, 'utf8'));
if (prior && (prior.projectOrigin !== origin || prior.origin !== app || prior.publicKey !== anon || prior.environment !== 'staging')) {
  throw Error('Existing manifest belongs to a different lab');
}
const pairs = prior?.pairs ?? [];
const users = Number(process.env.LOCAL_USERS ?? (pairs.length * 2 || 204));
const inboxSize = Number(process.env.LOCAL_INBOX_SIZE ?? (1 + (pairs[0]?.accounts[0].otherConversations?.length ?? 0)));
if (!Number.isInteger(inboxSize) || inboxSize < 1 || inboxSize > 100 ||
    pairs.some(pair => pair.accounts.some(a => (a.otherConversations?.length ?? 0) !== inboxSize - 1))) {
  throw Error('Use LOCAL_INBOX_SIZE from 1 to 100 and keep it fixed when resuming');
}
const concurrency = Number(process.env.LOCAL_SEED_CONCURRENCY ?? 8);
if (!Number.isInteger(users) || users < pairs.length*2 || users < 2 || users > 10000 || users % 2 ||
    !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
  throw Error('Use 2–10000 even LOCAL_USERS, at least existing accounts; seed concurrency 1–32');
}
const namespacePath = 'seed-namespace';
if (!existsSync(namespacePath)) writeFileSync(namespacePath, randomUUID(), { mode: 0o600, flag: 'wx' });
const namespace = readFileSync(namespacePath, 'utf8');
if (!uuid.test(namespace)) throw Error('Invalid seed namespace');
function stableId(label) {
  const bytes = createHash('sha256').update(namespace + ':' + label).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return bytes.toString('hex').replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
}

async function auth(path, key, body) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(origin + '/auth/v1/' + path, {
      method: 'POST', headers: { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(30000), redirect: 'error',
    });
    if (res.ok) return res.json();
    const retrySeconds = Number(res.headers.get('retry-after')) || 1;
    await res.body?.cancel();
    if (res.status !== 429 || attempt >= 3) throw Error('Local GoTrue ' + path + ' returned HTTP ' + res.status);
    await delay(Math.min(30, Math.max(1, retrySeconds, 2 ** attempt)) * 1000);
  }
}

async function sessionFor(email, existingId) {
  if (!email?.endsWith('@local.example')) throw Error('Expected synthetic local email');
  // GoTrue creates the account and issues a normal session, avoiding password hashing for disposable users.
  const link = await auth('admin/generate_link', admin, { type: 'magiclink', email });
  const session = await auth('verify', anon, { token_hash: link.hashed_token, type: 'email' });
  const claims = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString());
  const id = session.user?.id;
  if (!uuid.test(id) || claims.iss !== origin + '/auth/v1' || id !== claims.sub || (existingId && id !== existingId)) {
    throw Error('Local GoTrue issued unexpected identity');
  }
  return { id, cookie: 'sb-127-auth-token=base64-' + Buffer.from(JSON.stringify(session)).toString('base64url') };
}

function save() {
  const known = pairs.length * 2;
  const socketStages = [...new Set([24, 100, 200, 500, 1000, 2000, 5000, known].filter(n => n <= known))];
  writeFileSync(manifestPath + '.tmp', JSON.stringify({
    environment: 'staging', origin: app, projectOrigin: origin, publicKey: anon, ...prior, pairs, socketStages,
    accountsPerSecond: prior?.accountsPerSecond ?? 8, holdSeconds: prior?.holdSeconds ?? 30,
    messagesPerSecond: prior?.messagesPerSecond ?? 10, deliveryP95Ms: prior?.deliveryP95Ms ?? 2000,
  }), { mode: 0o600 });
  renameSync(manifestPath + '.tmp', manifestPath);
}

async function bounded(indices, work) {
  let next = 0;
  let failure;
  await Promise.all(Array.from({ length: Math.min(concurrency, indices.length) }, async () => {
    while (next < indices.length && !failure) {
      const index = indices[next++];
      try { await work(index); } catch (error) { failure = error; }
    }
  }));
  if (failure) throw failure;
}

const chunkUsers = 200;
while (pairs.length * 2 < users) {
  const first = pairs.length * 2;
  const size = Math.min(chunkUsers, users - first);
  const accounts = Array(size);
  await bounded(Array.from({ length: size }, (_,i) => i), async i => {
    accounts[i] = await sessionFor(stableId('account-' + (first+i)) + '@local.example');
  });
  const added = [];
  for (let i = 0; i < size; i += 2) added.push({ conversation: stableId('room-' + (first+i)), accounts: accounts.slice(i, i+2) });
  const rooms = [];
  const members = [];
  // Only the first room in each pair receives traffic. Rotate the other participants within this checkpoint.
  for (const [index, pair] of added.entries()) {
    for (let offset = 0; offset < inboxSize; offset++) {
      const id = offset === 0 ? pair.conversation : stableId(pair.conversation + '-' + offset);
      const peer = added[(index + offset) % added.length].accounts[1];
      rooms.push("('" + id + "')");
      for (const account of [pair.accounts[0], peer]) {
        members.push("('" + id + "','" + account.id + "')");
        if (offset) (account.otherConversations ??= []).push(id);
      }
    }
  }
  const sql = 'begin; insert into public.conversations(id) values ' + rooms.join(',') + ' on conflict do nothing;' +
    'insert into public.conversation_participants(conversation_id,user_id) values ' + members.join(',') + ' on conflict do nothing; commit;';
  execFileSync('docker', ['exec', '-i', container, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], {input: sql});
  pairs.push(...added);
  save();
  console.log('Provisioned local accounts:', pairs.length * 2, '/', users);
}

// A previous manifest may contain genuine but expired lab sessions. Renew through GoTrue using the same account.
const flat = pairs.flatMap(pair => pair.accounts);
for (let offset = 0; offset < flat.length; offset += chunkUsers) {
  let changed = false;
  const slice = flat.slice(offset, offset + chunkUsers);
  await bounded(slice.map((_, i) => i), async i => {
    const account = slice[i];
    const encoded = account.cookie.split('=base64-')[1];
    const session = JSON.parse(Buffer.from(encoded, 'base64url').toString());
    const claims = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString());
    if (claims.exp * 1000 < Date.now() + 1800000) {
      Object.assign(account, await sessionFor(claims.email, account.id));
      changed = true;
    }
  });
  if (changed) save();
}
console.log('Local accounts:', users, 'private conversations:', pairs.length * inboxSize, 'per inbox:', inboxSize);
