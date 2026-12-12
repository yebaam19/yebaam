import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { DELETE } from '@/app/api/conversations/[id]/route';

const auth = vi.hoisted(() => ({ getUser: vi.fn() }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/utils/supabase/server', () => ({ getServerClient: async () => ({ auth, rpc }) }));

const room = 'a51d5567-e832-4e7e-80ae-e9edba2cd159';
function request(id = room) {
  return DELETE(new NextRequest(`http://localhost/api/conversations/${id}?userId=other`, {
    method: 'DELETE',
  }), { params: Promise.resolve({ id }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.getUser.mockResolvedValue({ data: { user: { id: 'viewer' } } });
});

it('rejects invalid ids and unauthenticated requests before calling the database', async () => {
  expect((await request('invalid')).status).toBe(400);
  auth.getUser.mockResolvedValueOnce({ data: { user: null } });
  expect((await request()).status).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
});

it('rejects non-members and does not leak database errors', async () => {
  rpc.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ error: { message: 'private' } });
  expect((await request()).status).toBe(403);
  const failed = await request();
  expect(failed.status).toBe(500);
  expect(await failed.text()).not.toContain('private');
});

it('leaves viewer identity and deletion time to the database', async () => {
  const clearedAt = '2026-12-12T10:00:00.000Z';
  rpc.mockResolvedValueOnce({ data: clearedAt });
  expect(await (await request()).json()).toEqual({ clearedAt });
  expect(rpc).toHaveBeenCalledExactlyOnceWith('clear_my_conversation', { target_id: room });
});
