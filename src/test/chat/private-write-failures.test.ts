import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { PATCH } from '@/app/api/conversations/[id]/messages/[messageId]/route';
import { pronounceClave } from '@/features/umbral/actions/umbral.actions';

const mocks = vi.hoisted(() => ({
  lookup: vi.fn(), insert: vi.fn(), update: vi.fn(), encrypt: vi.fn(),
}));
vi.mock('@/lib/server/chat-crypto', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/server/chat-crypto')>()),
  encryptChatContent: mocks.encrypt,
}));
vi.mock('@/utils/supabase/server', () => ({
  getServerAccessToken: async () => 'demo-token',
  getServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'demo' } } }) },
    from: () => {
      const chain = {
        select: () => chain, eq: () => chain, gte: async () => ({ count: 0 }),
        maybeSingle: mocks.lookup, insert: mocks.insert, update: mocks.update,
      };
      return chain;
    },
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.encrypt.mockReturnValue(null);
});

it.each([
  [{ data: { id: 'room', club_id: null } }, 503],
  [{ data: null, error: { code: 'unavailable' } }, 503],
  [{ data: null }, 403],
] as const)('keeps the previous message if its privacy or encryption cannot be established', async (lookup, status) => {
  mocks.lookup.mockResolvedValue(lookup);
  const response = await PATCH(new NextRequest('http://localhost', {
    method: 'PATCH', body: JSON.stringify({ content: 'texto ficticio' }),
  }), { params: Promise.resolve({ id: 'room', messageId: 'message' }) });
  expect(response.status).toBe(status);
  expect(mocks.update).not.toHaveBeenCalled();
});

it('does not insert an Umbral attempt when encryption is unavailable', async () => {
  expect(await pronounceClave('prueba')).toEqual({ ok: false, error: 'unknown' });
  expect(mocks.encrypt).toHaveBeenCalledWith('prueba', 'umbral:demo');
  expect(mocks.insert).not.toHaveBeenCalled();
});
