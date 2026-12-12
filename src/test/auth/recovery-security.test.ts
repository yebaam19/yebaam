import { beforeEach, expect, it, vi } from 'vitest';
const { find, update, captcha, consume, reset } = vi.hoisted(() => ({
  find: vi.fn(), update: vi.fn(), captcha: vi.fn(), consume: vi.fn(), reset: vi.fn(),
}));
const { after, send } = vi.hoisted(() => ({
  after: vi.fn<(task: () => Promise<void>) => void>(), send: vi.fn(),
}));
vi.mock('next/server', () => ({ after }));
vi.mock('@/features/auth/actions/_otp-shared', () => ({
  findUserByEmail: find, generateCode: () => '123456', hashCode: (v: string) => `hash:${v}`,
  getRemoteIp: async () => '192.0.2.1', consumeOtpAttempt: consume, resetOtpAttempts: reset,
  OTP_TTL_MINUTES: 10, MAX_ATTEMPTS: 5,
}));
vi.mock('@/utils/supabase/server', () => ({ getServiceClient: () => ({
  auth: { admin: { updateUserById: update } },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
}) }));
vi.mock('@/services/email/resend.service', () => ({ sendPasswordResetEmail: send }));
vi.mock('@/lib/turnstile', () => ({ verifyTurnstileToken: captcha }));
const allowVerification = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/features/auth/actions/_verification-limit', () => ({ allowVerification }));
import { requestPasswordResetAction, resetPasswordAction } from '@/features/auth/actions/password-recovery.actions';
beforeEach(() => {
  vi.resetAllMocks(); captcha.mockResolvedValue({ ok: true }); update.mockResolvedValue({ error: null });
  consume.mockResolvedValue({ available: true, lockedOut: false });
});
const input = { email: 'synthetic@example.invalid', otp: '123456', newPassword: 'Synthetic-Password123!' };
it('acknowledges both requests before lookup and sends only to the existing account', async () => {
  find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'synthetic', app_metadata: {} });
  const first = await requestPasswordResetAction(input);
  expect(first).toMatchObject({ ok: true });
  expect(await requestPasswordResetAction(input)).toEqual(first);
  expect(after).toHaveBeenCalledTimes(2);
  expect(find).not.toHaveBeenCalled();
  await after.mock.calls[0][0]();
  expect(update).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  await after.mock.calls[1][0]();
  expect(update).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledWith({ to: input.email, code: '123456', firstName: null });
});
it('keeps wrong-code responses independent of account existence', async () => {
  find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'synthetic', app_metadata: {} });
  expect(await resetPasswordAction(input)).toEqual(await resetPasswordAction(input));
});
it('keeps successful password recovery', async () => {
  find.mockResolvedValue({ id: 'synthetic', app_metadata: { password_reset: {
    code_hash: 'hash:123456', expires_at: new Date(Date.now() + 60000).toISOString(), attempts: 0,
  } } });
  expect(await resetPasswordAction(input)).toMatchObject({ ok: true });
  expect(update).toHaveBeenCalledWith('synthetic', {
    password: input.newPassword, app_metadata: { password_reset: null },
  });
  expect(reset).toHaveBeenCalled();
});
it('keeps the counter locked when Auth cannot retire the recovery code', async () => {
  find.mockResolvedValue({ id: 'synthetic', app_metadata: { password_reset: {
    code_hash: 'hash:123456', expires_at: new Date(Date.now() + 60000).toISOString(),
  } } });
  consume.mockResolvedValue({ available: true, lockedOut: true });
  update.mockResolvedValue({ error: { message: 'synthetic revocation failure' } });
  expect((await resetPasswordAction(input)).ok).toBe(false);
  expect(update).toHaveBeenCalledWith('synthetic', { app_metadata: { password_reset: null } });
  expect(reset).not.toHaveBeenCalled();
});
it('rejects a missing CAPTCHA before looking up the account', async () => {
  captcha.mockResolvedValue({ ok: false, reason: 'CAPTCHA requerido' });
  expect(await requestPasswordResetAction(input)).toMatchObject({ ok: false });
  expect(after).not.toHaveBeenCalled();
  expect(find).not.toHaveBeenCalled();
});

it('stops before account lookup if the shared limit is reached or unavailable', async () => {
  allowVerification.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('internal'));
  expect((await resetPasswordAction(input)).ok).toBe(false);
  expect((await resetPasswordAction(input)).ok).toBe(false);
  expect(allowVerification).toHaveBeenCalledWith('password_reset', input.email);
  expect(find).not.toHaveBeenCalled();
});
