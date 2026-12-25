import { fetchDecryptedContent } from '@/features/chat/lib/messageCipher';
import type { DbMessageRow } from '@/features/chat/lib/messageRows';
import { loadRecentHistory } from '@/features/chat/lib/recent-history';
import { subscribeChatEvents } from '@/features/chat/lib/subscribeChatEvents';
import { watchThread } from '@/features/chat/lib/watch-thread';
import { subscribeToTable, unsubscribe, type SubscribeToTableOptions } from '@/utils/supabase/realtime';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ user: { id: 'viewer' } }));
vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: { getState: () => session },
}));
vi.mock('@/utils/supabase/realtime', () => ({
  subscribeToTable: vi.fn(() => ({})), unsubscribe: vi.fn(),
}));
vi.mock('@/features/chat/lib/messageCipher', () => ({
  isEncryptedContent: (content: string) => content.startsWith('encrypted:'),
  fetchDecryptedContent: vi.fn(),
}));
vi.mock('@/features/chat/lib/recent-history', () => ({ loadRecentHistory: vi.fn() }));

const cleanups: Array<() => void> = [];
beforeEach(() => {
  vi.clearAllMocks();
  session.user.id = 'viewer';
});
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
});

function open(id: string) {
  const apply = vi.fn();
  const close = watchThread(id, apply);
  cleanups.push(close);
  return { apply, close };
}
function inbox(ids: string[]) {
  const onMessage = vi.fn();
  const scope = subscribeChatEvents('viewer', { onMessage, onRead: vi.fn() });
  scope.setConversations(ids);
  cleanups.push(scope.stop);
  return { ...scope, onMessage };
}
function bindings(event: 'INSERT' | 'UPDATE') {
  return vi.mocked(subscribeToTable).mock.calls.map(([options]) => options as SubscribeToTableOptions<DbMessageRow>)
    .filter(binding => binding.table === 'messages' && binding.events?.includes(event));
}
function send(binding: SubscribeToTableOptions<DbMessageRow>, id: string, room: string, content = 'text') {
  binding.onChange({
    schema: 'public', table: 'messages', eventType: binding.events![0], old: {},
    new: { id, conversation_id: room, sender_id: 'peer', content, created_at: '2026-12-01' } as DbMessageRow,
  });
}

it('uses a single insert filter and decryption for the inbox and two views, and keeps edits local', async () => {
  const list = inbox(['a', 'b']);
  const insert = bindings('INSERT')[0];
  insert.onReplicationReady?.();
  const page = open('a');
  const bubble = open('a');
  expect(bindings('INSERT')).toHaveLength(1);
  vi.mocked(fetchDecryptedContent).mockResolvedValueOnce('hello');
  send(insert, 'one', 'a', 'encrypted:1');
  await Promise.resolve();
  expect(fetchDecryptedContent).toHaveBeenCalledOnce();
  expect(list.onMessage).toHaveBeenCalledOnce();
  expect(page.apply.mock.calls[0][0]([])[0].content).toBe('hello');
  expect(bubble.apply).toHaveBeenCalledOnce();
  send(insert, 'two', 'b');
  send(bindings('UPDATE')[0], 'one', 'a', 'edit');
  expect(list.onMessage).toHaveBeenCalledTimes(2);
  expect(page.apply).toHaveBeenCalledTimes(2);
  expect(bubble.apply).toHaveBeenCalledOnce();
  page.close();
  bubble.close();
  send(insert, 'three', 'a');
  expect(list.onMessage).toHaveBeenCalledTimes(3);
  expect(unsubscribe).toHaveBeenCalledTimes(2);
});

it('keeps an open thread outside the inbox page and ignores superseded filters', () => {
  const thread = open('a');
  const first = bindings('INSERT')[0];
  first.onReplicationReady?.();
  const list = inbox(['b']);
  const second = bindings('INSERT')[1];
  expect(second.filter).toBe('conversation_id=in.(a,b)');
  send(first, 'one', 'a');
  send(second, 'one', 'a');
  expect(thread.apply).toHaveBeenCalledOnce();
  expect(list.onMessage).not.toHaveBeenCalled();
  list.setConversations(['c']);
  const last = bindings('INSERT')[2];
  second.onReplicationReady?.();
  send(second, 'bad', 'a');
  last.onReplicationReady?.();
  send(first, 'late', 'a');
  send(last, 'two', 'a');
  send(last, 'three', 'c');
  expect(thread.apply).toHaveBeenCalledTimes(2);
  expect(list.onMessage).toHaveBeenCalledOnce();
  thread.close();
  expect(bindings('INSERT').at(-1)?.filter).toBe('conversation_id=in.(c)');
});

it('reconciles a reconnected insert stream without refetching history for membership changes', async () => {
  const list = inbox(['a']);
  const thread = open('a');
  const first = bindings('INSERT')[0];
  first.onReplicationReady?.();
  list.setConversations(['a', 'b']);
  const replacement = bindings('INSERT')[1];
  replacement.onReplicationReady?.();
  first.onReplicationReady?.();
  expect(loadRecentHistory).not.toHaveBeenCalled();
  vi.mocked(loadRecentHistory).mockResolvedValueOnce({ messages: [] });
  replacement.onReplicationReady?.();
  await Promise.resolve();
  expect(loadRecentHistory).toHaveBeenCalledExactlyOnceWith('a');
  expect(thread.apply).toHaveBeenCalledOnce();
  thread.close();
  replacement.onReplicationReady?.();
  expect(loadRecentHistory).toHaveBeenCalledOnce();
});

it('discards late decryption after a listener closes or its account changes', async () => {
  const list = inbox(['a']);
  const oldThread = open('a');
  const request = Promise.withResolvers<string>();
  vi.mocked(fetchDecryptedContent).mockReturnValueOnce(request.promise);
  send(bindings('INSERT')[0], 'one', 'a', 'encrypted:1');
  list.stop();
  session.user.id = 'other';
  const nextThread = open('a');
  expect(bindings('INSERT')).toHaveLength(2);
  request.resolve('private');
  await request.promise;
  expect(list.onMessage).not.toHaveBeenCalled();
  expect(oldThread.apply).not.toHaveBeenCalled();
  expect(nextThread.apply).not.toHaveBeenCalled();
  send(bindings('INSERT')[1], 'two', 'a');
  expect(nextThread.apply).toHaveBeenCalledOnce();
});
