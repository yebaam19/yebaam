import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/posts/route';
import { getServerClient } from '@/utils/supabase/server';

vi.mock('@/utils/supabase/server', () => ({ getServerClient: vi.fn() }));

const getUser = vi.fn();
const rpc = vi.fn();
const from = vi.fn();
const request = (extra = '') => new NextRequest('http://localhost/api/posts?scope=suggestions' + extra);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getServerClient).mockResolvedValue({
    auth: { getUser }, rpc, from,
  } as unknown as Awaited<ReturnType<typeof getServerClient>>);
  getUser.mockResolvedValue({ data: { user: { id: 'viewer' } }, error: null });
});

it('hydrates one authorized page and keeps the existing reaction and diversity ranking', async () => {
  const post = (id: string, author: string) => ({
    id, author_id: author, created_at: '2026-01-01T00:00:00Z', privacy: 'public',
  });
  rpc.mockResolvedValue({ data: [post('1', 'a'), post('2', 'b'), post('3', 'b')], error: null });
  const eq = vi.fn().mockReturnThis();
  from.mockImplementation((table) => ({
    select: vi.fn().mockReturnThis(),
    eq,
    in: async () => ({
      data: table === 'reactions' ? [{ post_id: '2', type: 'like' }] : [{ id: 'a', username: 'Ada' }],
    }),
  }));

  const response = await GET(request('&userId=other&page=2&limit=3'));
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(rpc).toHaveBeenCalledExactlyOnceWith('get_suggested_posts', { p_limit: 3, p_offset: 3 });
  expect(from.mock.calls.flat().sort()).toEqual(['profiles', 'reactions']);
  expect(eq).toHaveBeenCalledWith('user_id', 'viewer');
  expect(await response.json()).toMatchObject({
    success: true,
    data: [{ id: '2', currentUserReaction: 'LIKE' }, { id: '1', author: { username: 'Ada' } }, { id: '3' }],
  });
});

it('bounds the page and avoids extra reads on an empty result', async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  const response = await GET(request('&page=9999&limit=9999'));
  expect(rpc).toHaveBeenCalledWith('get_suggested_posts', { p_limit: 100, p_offset: 9900 });
  expect(from).not.toHaveBeenCalled();
  expect(await response.json()).toEqual({ success: true, data: [] });
});

it('keeps the empty response for signed-out callers without querying the feed', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: { message: 'expired' } });
  expect(await (await GET(request())).json()).toEqual({ success: true, data: [] });
  expect(rpc).not.toHaveBeenCalled();
  expect(from).not.toHaveBeenCalled();
});

it('fails closed if membership exclusions cannot be checked', async () => {
  rpc.mockResolvedValue({ data: null, error: { message: 'internal details' } });
  const response = await GET(request());
  expect(response.status).toBe(503);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual({ error: 'Unable to load suggestions' });
  expect(from).not.toHaveBeenCalled();
});
