import { beforeEach, expect, it, vi } from 'vitest';
import { resendOtpAction } from '@/features/auth/actions/otp-signup.actions';

const { after, existingCode, pendingId, send, captcha, insert, revoke } = vi.hoisted(() => ({
  after: vi.fn<(task: () => Promise<void>) => void>(),
  existingCode: vi.fn(), pendingId: vi.fn(), send: vi.fn(), captcha: vi.fn(), insert: vi.fn(), revoke: vi.fn(),
}));
vi.mock('next/server', () => ({ after }));
vi.mock('@/utils/supabase/server', () => ({ getServiceClient: () => ({
  rpc: pendingId,
  from: (table: string) => {
    if (table === 'profiles') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
    const rows = { in: () => rows, eq: () => rows, order: () => rows, limit: () => rows, maybeSingle: existingCode };
    return { select: () => rows, insert, update: () => ({ eq: () => ({ eq: () => ({ is: revoke }) }) }) };
  },
}) }));
vi.mock('@/services/email/resend.service', () => ({ sendOtpEmail: send }));
vi.mock('@/features/auth/actions/_otp-shared', () => ({
  getRemoteIp: async () => '192.0.2.1', generateCode: () => '123456',
  hashCode: () => 'synthetic-hash', otpExpiresAt: () => '2030-01-01',
}));
vi.mock('@/lib/turnstile', () => ({ verifyTurnstileToken: captcha }));

beforeEach(() => {
  vi.resetAllMocks();
  captcha.mockResolvedValue({ ok: true });
  existingCode.mockResolvedValue({ data: { user_id: 'pending-id' } });
  revoke.mockResolvedValue({ error: null });
  insert.mockResolvedValue({ error: null });
});
const input = { email: 'Synthetic@example.invalid' };

it('acknowledges both requests before the pending-account lookup and sends only for a match', async () => {
  const ack = await resendOtpAction(input);
  expect(ack.ok).toBe(true);
  expect(await resendOtpAction(input)).toEqual(ack);
  expect(pendingId).not.toHaveBeenCalled();
  expect(existingCode).not.toHaveBeenCalled();
  pendingId.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: 'pending-id' });
  await after.mock.calls[0][0]();
  expect(send).not.toHaveBeenCalled();
  await after.mock.calls[1][0]();
  expect(pendingId).toHaveBeenCalledWith('pending_password_signup_id', { p_email: 'synthetic@example.invalid' });
  expect(send).toHaveBeenCalledOnce();
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'pending-id', purpose: 'signup' }));
});
it('only resends for the pending owner of an existing Yebaam signup code', async () => {
  existingCode.mockResolvedValueOnce({ data: null });
  await resendOtpAction(input);
  await after.mock.calls[0][0]();
  expect(pendingId).not.toHaveBeenCalled();
  pendingId.mockResolvedValue({ data: 'different-user' });
  await resendOtpAction(input);
  await after.mock.calls[1][0]();
  expect(send).not.toHaveBeenCalled();
});
it('requires action-bound CAPTCHA before scheduling the lookup', async () => {
  captcha.mockResolvedValue({ ok: false, reason: 'CAPTCHA requerido' });
  expect(await resendOtpAction(input)).toMatchObject({ ok: false });
  expect(captcha).toHaveBeenCalledWith(undefined, { remoteIp: '192.0.2.1', expectedAction: 'resend-otp' });
  expect(after).not.toHaveBeenCalled();
});
it('does not issue a replacement if revoking previous codes failed', async () => {
  pendingId.mockResolvedValue({ data: 'pending-id' });
  revoke.mockResolvedValue({ error: { message: 'synthetic failure' } });
  await resendOtpAction(input);
  await after.mock.calls[0][0]();
  expect(insert).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});
