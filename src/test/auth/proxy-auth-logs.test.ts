import { NextRequest, NextResponse } from 'next/server';
import { afterEach, expect, it, vi } from 'vitest';
import { proxy } from '@/proxy';

const { claims } = vi.hoisted(() => ({ claims: vi.fn() }));
vi.mock('@/utils/supabase/claims', () => ({ getAuthClaimsUser: claims }));
vi.mock('@/utils/supabase/middleware', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/utils/supabase/middleware')>(),
  createClient: () => ({ supabase: {}, supabaseResponse: NextResponse.next() }),
}));

afterEach(() => vi.restoreAllMocks());

it.each(['returned', 'thrown'])('excludes %s provider error details from login logs', async (kind) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const error = Object.assign(new Error('synthetic private detail'), { status: 503 });
  if (kind === 'returned') claims.mockResolvedValueOnce({ user: null, error });
  else claims.mockRejectedValueOnce(error);
  await proxy(new NextRequest('https://example.test/login'));
  expect(warn.mock.calls).toEqual([[kind === 'returned'
    ? '[proxy] supabase.auth.getClaims returned an error'
    : '[proxy] supabase.auth.getClaims threw an unexpected error']]);
});
