import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as followers } from '@/app/api/blogs/[idOrSlug]/followers/route';
import { GET as search } from '@/app/api/search/users/route';
import { PROFILE_WITH_BADGES } from '@/features/profile/services/profile/profile.reads';

const { getUser, from } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock('@/utils/supabase/server', () => ({
  getServerClient: async () => ({ auth: { getUser }, from }),
}));

const request = new NextRequest('http://localhost/api/search/users?q=prueba');
const context = { params: Promise.resolve({ idOrSlug: 'blog' }) };

beforeEach(() => vi.clearAllMocks());

it.each([
  { data: { user: null }, error: null },
  { data: { user: { id: 'guest', is_anonymous: true } }, error: null },
  { data: { user: { id: 'owner' } }, error: { status: 401 } },
])('denies directory and follower reads before querying tables (%j)', async (auth) => {
  getUser.mockResolvedValue(auth);
  expect((await search(request)).status).toBe(401);
  expect((await followers(request, context)).status).toBe(401);
  expect(from).not.toHaveBeenCalled();
});

it('does not query a blog roster for another account', async () => {
  getUser.mockResolvedValue({ data: { user: { id: 'reader' } } });
  const blog = { id: 'blog', owner_id: 'owner' };
  from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: blog }) }) }) });
  expect((await followers(request, context)).status).toBe(403);
  expect(from).toHaveBeenCalledExactlyOnceWith('blogs');
});

it('keeps sensitive fields out of the shared profile query', () => {
  expect(PROFILE_WITH_BADGES).not.toMatch(/birth_date|phone_number|secondary_email|coordinates/);
});
