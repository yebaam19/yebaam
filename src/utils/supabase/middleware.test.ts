import { createServerClient } from '@supabase/ssr';
import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import { createClient, redirectWithCookies } from '@/utils/supabase/middleware';

vi.mock('@supabase/ssr', () => ({ createServerClient: vi.fn() }));

const login = new URL('https://example.test/login');
const feed = new URL('/feed', login);
const cacheHeaders = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate, max-age=0',
  Expires: '0',
  Pragma: 'no-cache',
};

it('preserves session cookies and cache headers on refresh and redirect', async () => {
  const client = createClient(new NextRequest(login));
  const cookies = vi.mocked(createServerClient).mock.lastCall![2].cookies;
  for (const name of ['sb-session.0', 'sb-session.1']) {
    await cookies.setAll!([{ name, value: 'synthetic', options: { path: '/' } }], cacheHeaders);
  }
  const redirect = redirectWithCookies(feed, client);
  expect(redirect.headers.get('location')).toBe(feed.href);
  expect(redirect.headers.has('x-middleware-request-cookie')).toBe(false);
  for (const response of [client.supabaseResponse, redirect]) {
    for (const [name, value] of Object.entries(cacheHeaders)) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(response.cookies.getAll().map((cookie) => cookie.name)).toEqual(['sb-session.0', 'sb-session.1']);
  }
});

it('marks cookie expiry and session-dependent redirects private', () => {
  const client = createClient(new NextRequest(login, { headers: { cookie: 'sb-session=synthetic' } }));
  expect(redirectWithCookies(feed, client).headers.get('Cache-Control')).toBe('private, no-store');
  client.clearAuthCookies();
  for (const response of [client.supabaseResponse, redirectWithCookies(feed, client)]) {
    expect(response.cookies.get('sb-session')?.maxAge).toBe(0);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  }
});
