import { beforeEach, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { conversationCache } from '@/features/chat/lib/conversation-cache';
import { discardHistory, loadRecentHistory, preloadHistory } from '@/features/chat/lib/recent-history';
import { watchThread } from '@/features/chat/lib/watch-thread';
import { chatService } from '@/features/chat/services/chat.service';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import { MessageStatus, type Message } from '@/features/chat/types';

vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: create(() => ({ user: { id: 'viewer' } })),
}));
vi.mock('@/features/chat/services/chat.service', () => ({
  chatService: { getRecentConversationMessages: vi.fn() },
}));
vi.mock('@/utils/supabase/realtime', () => ({
  subscribeToTable: vi.fn(() => 'channel'), unsubscribe: vi.fn(),
}));

const load = vi.mocked(chatService.getRecentConversationMessages);
const message: Message = {
  id: 'one', conversationId: 'room', senderId: 'peer', content: 'hola',
  media: null, status: MessageStatus.SENT, replyToId: null, isDeleted: false,
  createdAt: new Date(0), updatedAt: new Date(0),
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null });
  useAuthStore.setState({ user: { id: 'viewer' } as never });
});

it('shares the cold read between a press and the thread, without preloading a warm room', async () => {
  const request = Promise.withResolvers<{ messages: Message[] }>();
  load.mockReturnValueOnce(request.promise);
  preloadHistory('room');
  const opened = loadRecentHistory('room');
  request.resolve({ messages: [message] });
  await opened;
  expect(conversationCache.getMessages('room')).toEqual([message]);
  preloadHistory('room');
  expect(load).toHaveBeenCalledExactlyOnceWith('room');
});

it('cannot populate the next session with the result of a closed session', async () => {
  const request = Promise.withResolvers<{ messages: Message[] }>();
  load.mockReturnValueOnce(request.promise);
  preloadHistory('room');
  const opened = loadRecentHistory('room');
  useAuthStore.setState({ user: null });
  useAuthStore.setState({ user: { id: 'viewer' } as never });
  request.resolve({ messages: [message] });
  await expect(opened).rejects.toThrow('sesión');
  expect(conversationCache.getMessages('room')).toBeNull();
});

it('catches up on reconnect but ignores a late result after closing', async () => {
  const apply = vi.fn();
  const stop = watchThread('room', apply);
  const options = vi.mocked(subscribeToTable).mock.calls[0][0];
  options.onReplicationReady?.();
  expect(load).not.toHaveBeenCalled();
  load.mockResolvedValueOnce({ messages: [message] });
  options.onReplicationReady?.();
  await loadRecentHistory('room');
  expect(apply.mock.calls[0][0]([])).toEqual([message]);
  load.mockResolvedValueOnce({ messages: [] });
  options.onReplicationReady?.();
  stop();
  await loadRecentHistory('room');
  expect(apply).toHaveBeenCalledTimes(1);
  expect(unsubscribe).toHaveBeenCalledWith('channel');
});

it('cannot restore the previous history after a clear while preloading', async () => {
  const request = Promise.withResolvers<{ messages: Message[] }>();
  load.mockReturnValueOnce(request.promise);
  preloadHistory('room');
  const opened = loadRecentHistory('room');
  discardHistory('room');
  request.resolve({ messages: [message] });
  await expect(opened).rejects.toThrow();
  expect(conversationCache.getMessages('room')).toEqual([]);
});
