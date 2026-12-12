import { beforeEach, expect, it, vi } from 'vitest';
import { clearCached, getCached, setCached, subscribe } from '@/lib/hooks/cacheStore';
import { usePostStore } from '@/app/(app)/feed/post/stores/post.store';
import { postService } from '@/app/(app)/feed/post/services/post.service';
import type { Post } from '@/app/(app)/feed/post/interfaces/post.interfaces';

let viewer = 'me';
vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: { getState: () => ({ user: { id: viewer } }) },
}));
vi.mock('@/app/(app)/feed/post/services/post.service', () => ({
  postService: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));

const post: Post = {
  id: 'p',
  author: { id: 'me', username: 'ana', firstName: 'Ana', lastName: 'Gómez' },
  content: 'Antes',
  mediaFiles: [],
  privacy: { value: 'public' },
  reactionsCount: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 },
  createdAt: '2026-10-01T12:00:00Z',
  updatedAt: '2026-10-01T12:00:00Z',
};
const timeline = 'posts::timeline';
const wall = 'posts::business::shop';
const detail = 'posts::p';
const suggestions = 'posts::suggestions::me';
const shopPost = { ...post, businessId: 'shop' };
const list = (...data: Post[]) => ({ data, fetchedAt: 123 });

beforeEach(() => {
  viewer = 'me';
  usePostStore.setState(usePostStore.getInitialState(), true);
  for (const key of [timeline, wall, detail, suggestions]) clearCached(key);
});

it('keeps the original age of each page and its business badge on edit', async () => {
  const previous = { ...shopPost, businessName: 'Café' };
  const updated = { ...shopPost, content: 'Después' };
  vi.mocked(postService.update).mockResolvedValue(updated);
  for (const key of [wall, timeline, suggestions]) setCached(key, list(previous));
  await usePostStore.getState().updatePost(post.id, { content: updated.content });
  for (const key of [wall, timeline, suggestions]) {
    expect(getCached(key)).toEqual(list({ ...updated, businessName: 'Café' }));
  }
  expect(getCached(detail)).toMatchObject({ data: updated });
});

it('deletes from a business wall even when the store has no rows and leaves unrelated lists alone', async () => {
  setCached(wall, list(shopPost));
  setCached(timeline, list({ ...post, id: 'other' }));
  const notify = vi.fn();
  const off = subscribe(timeline, notify);
  try {
    await usePostStore.getState().deletePost(post.id, 'shop');
    expect(getCached(wall)).toEqual(list());
    expect(notify).not.toHaveBeenCalled();
  } finally {
    off();
  }
});

it('does not turn a cold cache into a partial page', async () => {
  vi.mocked(postService.create).mockResolvedValue(post);
  await usePostStore.getState().createPost({});
  expect(getCached(timeline)).toBeUndefined();
  await usePostStore.getState().deletePost(post.id);
  expect(getCached(timeline)).toBeUndefined();
});

it('adds a business post once to its own wall', async () => {
  setCached(timeline, list());
  setCached(wall, list());
  vi.mocked(postService.create).mockResolvedValue(shopPost);
  for (let i = 0; i < 2; i++) await usePostStore.getState().createPost({ businessId: 'shop' });
  expect(getCached(wall)).toEqual(list(shopPost));
  expect(getCached(timeline)).toEqual(list());
});

it.each([{ pageId: 'page' }, { blogId: 'blog' }])('keeps %o out of the personal feed', async scope => {
  setCached(timeline, list());
  vi.mocked(postService.create).mockResolvedValue(post);
  await usePostStore.getState().createPost(scope);
  expect(getCached(timeline)).toEqual(list());
});

it('ignores a response from the previous viewer', async () => {
  vi.mocked(postService.create).mockResolvedValue(post);
  const request = usePostStore.getState().createPost({});
  viewer = 'other';
  setCached(timeline, list());
  await request;
  expect(getCached(timeline)).toEqual(list());
  expect(usePostStore.getState().posts).toEqual([]);
});
