import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCommentSocket } from '@/app/(app)/feed/comments/hooks/useCommentSocket';

const mocks = vi.hoisted(() => ({
  subscribe: vi.fn(), unsubscribe: vi.fn(), profile: vi.fn(), addComment: vi.fn(),
  incrementCommentsCount: vi.fn(),
}));
vi.mock('@/utils/supabase/realtime', () => ({
  subscribeToTable: mocks.subscribe, unsubscribe: mocks.unsubscribe,
}));
vi.mock('@/features/auth/store/auth.store', async () => {
  const { create } = await import('zustand');
  return { useAuthStore: create(() => ({ user: { id: 'viewer' } })) };
});
vi.mock('@/utils/supabase/client', () => {
  const query = { select: () => query, eq: () => query, maybeSingle: mocks.profile };
  return { supabase: { from: () => query } };
});
vi.mock('@/app/(app)/feed/comments/store/comment.store', () => ({
  useCommentStore: { getState: () => mocks },
}));
vi.mock('@/app/(app)/feed/post/stores/post.store', () => ({
  usePostStore: { getState: () => mocks },
}));

it('listens only to the open post, shares author reads and ignores late events after closing', async () => {
  const view = renderHook((post: string | null) => useCommentSocket(post), { initialProps: null as string | null });
  expect(mocks.subscribe).not.toHaveBeenCalled();
  mocks.subscribe.mockReturnValue('channel');
  view.rerender('open');
  const { filter, onChange } = mocks.subscribe.mock.calls[0][0];
  expect(filter).toBe('post_id=eq.open');
  const insert = (id: string, author = 'author', post = 'open') =>
    onChange({ eventType: 'INSERT', new: { id, author_id: author, post_id: post } });
  const lookup = Promise.withResolvers<{ data: null }>();
  mocks.profile.mockReturnValueOnce(lookup.promise);
  insert('other', 'author', 'different');
  insert('first');
  insert('second');
  expect(mocks.profile).toHaveBeenCalledOnce();
  await act(async () => lookup.resolve({ data: null }));
  expect(mocks.addComment).toHaveBeenCalledTimes(2);
  const last = Promise.withResolvers<{ data: null }>();
  mocks.profile.mockReturnValueOnce(last.promise);
  insert('late', 'new-author');
  view.unmount();
  expect(mocks.unsubscribe).toHaveBeenCalledWith('channel');
  await act(async () => last.resolve({ data: null }));
  expect(mocks.addComment).toHaveBeenCalledTimes(2);
});
