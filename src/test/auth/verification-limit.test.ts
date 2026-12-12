import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { allowVerification } from '@/features/auth/actions/_verification-limit';

const { rpc, ip } = vi.hoisted(() => ({ rpc: vi.fn(), ip: vi.fn() }));
vi.mock('@/utils/supabase/server', () => ({ getServiceClient: () => ({ rpc }) }));
vi.mock('@/features/auth/actions/_otp-shared', () => ({ getRemoteIp: ip }));

beforeEach(() => {
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'synthetic');
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
  ip.mockReturnValue('192.0.2.1');
});
afterEach(() => vi.unstubAllEnvs());

it('uses stable opaque buckets per purpose and normalizes email', async () => {
  await allowVerification('signup', ' Ana@example.invalid ');
  await allowVerification('signup', 'ana@example.invalid');
  await allowVerification('password_reset', 'ana@example.invalid');
  const [first, second, recovery] = rpc.mock.calls;
  expect(first).toEqual(['consume_verification_limit', {
    p_email_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
    p_ip_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
  }]);
  expect(first).toEqual(second);
  expect(first[1].p_email_hash).not.toEqual(recovery[1].p_email_hash);
  expect(first[1].p_ip_hash).not.toEqual(recovery[1].p_ip_hash);
});

it('enforces the email limit without an IP and rejects ambiguous responses', async () => {
  ip.mockReturnValue(null);
  rpc.mockResolvedValueOnce({ data: false }).mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: true, error: { message: 'internal' } });
  expect(await allowVerification('signup', 'a@example.invalid')).toBe(false);
  expect(rpc.mock.calls[0][1].p_ip_hash).toBeNull();
  await expect(allowVerification('signup', 'a@example.invalid')).rejects.toThrow('Verification limit unavailable');
  await expect(allowVerification('signup', 'a@example.invalid')).rejects.toThrow('Verification limit unavailable');
});
