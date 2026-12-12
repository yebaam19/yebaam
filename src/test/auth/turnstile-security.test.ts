import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { verifyTurnstileToken } from '@/lib/turnstile';

const siteverify = vi.fn();
const valid = { success: true, action: 'signup', hostname: 'www.yebaam.com' };
const verify = (token = 'fake') => verifyTurnstileToken(token, { expectedAction: 'signup' });

beforeEach(() => {
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'synthetic');
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubGlobal('fetch', siteverify.mockReset());
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each(['signup', 'password-reset', 'resend-otp'] as const)('validates %s once on the server', async action => {
  siteverify.mockResolvedValue(Response.json({ ...valid, action }));
  expect(await verifyTurnstileToken('fake', { expectedAction: action })).toEqual({ ok: true });
  expect(siteverify).toHaveBeenCalledExactlyOnceWith('https://challenges.cloudflare.com/turnstile/v0/siteverify',
    expect.objectContaining({ method: 'POST', cache: 'no-store' }));
  expect(siteverify.mock.calls[0][1].body.get('response')).toBe('fake');
});

it.each([
  { action: undefined }, { action: 'login' }, { hostname: undefined }, { hostname: 'localhost' },
  { hostname: 'www.yebaam.com.example.invalid' }, { success: 'true' },
  { success: false, 'error-codes': ['timeout-or-duplicate'] },
])('rejects an invalid verification result %j', async changes => {
  siteverify.mockResolvedValue(Response.json({ ...valid, ...changes }));
  expect(await verify()).toMatchObject({ ok: false });
});

it('restricts preview tokens to the current deployment', async () => {
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('VERCEL_URL', 'preview.example.invalid');
  siteverify.mockResolvedValueOnce(Response.json(valid))
    .mockResolvedValueOnce(Response.json({ ...valid, hostname: 'preview.example.invalid' }));
  expect(await verify()).toMatchObject({ ok: false });
  expect(await verify()).toEqual({ ok: true });
});

it('rejects empty or oversized tokens and missing secrets before calling Cloudflare', async () => {
  expect(await verify('')).toMatchObject({ ok: false });
  expect(await verify('x'.repeat(2049))).toMatchObject({ ok: false });
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('TURNSTILE_SECRET_KEY', '');
  expect(await verify()).toMatchObject({ ok: false });
  expect(siteverify).not.toHaveBeenCalled();
});

it('fails closed without returning network details', async () => {
  siteverify.mockRejectedValueOnce(new Error('internal details'));
  const result = await verify();
  expect(result.ok).toBe(false);
  expect(JSON.stringify(result)).not.toContain('internal details');
});
