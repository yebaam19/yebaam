import { beforeEach, expect, it, vi } from 'vitest';
import { verifyOtpAction, signupWithOtpAction } from '@/features/auth/actions/otp-signup.actions';
import { signupTermsVersion } from '@/features/legal/content/signup-terms-version.server';
import type { RegisterDTO } from '@/features/auth/interfaces/auth.interfaces';

const { read, update, confirm, create, deferred, captcha, send, recover, attempt, reset } = vi.hoisted(() => ({
  read: vi.fn(), update: vi.fn(), confirm: vi.fn(), create: vi.fn(),
  deferred: vi.fn<(task: () => Promise<void>) => void>(), captcha: vi.fn(),
  send: vi.fn(), recover: vi.fn(), attempt: vi.fn(), reset: vi.fn(),
}));
vi.mock('next/server', () => ({ after: deferred }));
vi.mock('@/utils/supabase/server', () => ({ getServiceClient: () => ({
  auth: { admin: { createUser: create, updateUserById: confirm } },
  from: () => ({
    select: () => {
      const q = { in: () => q, eq: () => q, is: () => q, order: () => q, limit: () => q, maybeSingle: read };
      return q;
    }, update,
  }),
}) }));
vi.mock('@/features/auth/actions/_otp-shared', () => ({
  getRemoteIp: async () => null, hashCode: () => 'digest', consumeOtpAttempt: attempt, resetOtpAttempts: reset,
}));
vi.mock('@/features/auth/actions/_signup-helpers', () => ({
  resolveCountryName: () => 'Colombia', resolveStateName: () => 'Bogotá',
  issueOtpFor: send, isEmailExistsError: (e: { code?: string }) => e?.code === 'email_exists',
  recoverExistingAccount: recover, signupAcknowledgement: { ok: true, message: 'ok' },
}));
vi.mock('@/lib/turnstile', () => ({ verifyTurnstileToken: captcha }));
const allowVerification = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/features/auth/actions/_verification-limit', () => ({ allowVerification }));

const input: RegisterDTO = {
  email: 'test@example.invalid', password: 'SyntheticPassword1', firstName: 'Ana', lastName: 'Test',
  birthDate: '1990-01-01', gender: 'OTHER', country: 'CO', state: 'DC', city: 'Bogotá',
  occupation: 'empleado', acceptedTerms: true, termsVersion: signupTermsVersion, captchaToken: 'synthetic',
};
beforeEach(() => { vi.resetAllMocks(); });

it('creates an unconfirmed signup only after the signup challenge, with the same acknowledgment for duplicates', async () => {
  captcha.mockResolvedValueOnce({ ok: false, reason: 'captcha' });
  expect((await signupWithOtpAction(input)).ok).toBe(false);
  expect(create).not.toHaveBeenCalled();
  expect(deferred).not.toHaveBeenCalled();
  captcha.mockResolvedValue({ ok: true });
  create.mockResolvedValueOnce({ data: { user: { id: 'uid' } } }).mockResolvedValueOnce({ error: { code: 'email_exists' } });
  const ack = await signupWithOtpAction(input);
  expect(ack.ok).toBe(true);
  expect(await signupWithOtpAction(input)).toEqual(ack);
  expect(captcha).toHaveBeenCalledWith('synthetic', { remoteIp: null, expectedAction: 'signup' });
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ email_confirm: false }));
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValue(undefined);
  recover.mockResolvedValue(undefined);
  for (const [task] of deferred.mock.calls) await task();
  expect(send).toHaveBeenCalledOnce();
  expect(recover).toHaveBeenCalledWith(input.email);
});

it('confirms only the request that atomically claimed a valid pending code', async () => {
  const request = { email: input.email, otp: '123456' };
  const row = { id: 'row', user_id: 'uid', expires_at: new Date(Date.now() + 60000).toISOString() };
  read.mockResolvedValueOnce({ data: null }).mockResolvedValue({ data: row });
  const absent = await verifyOtpAction(request);
  attempt.mockResolvedValue({ available: true, lockedOut: false });
  const claimResult = vi.fn().mockResolvedValueOnce({ data: { id: row.id } }).mockResolvedValueOnce({ data: null });
  const query = { eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(), maybeSingle: claimResult };
  update.mockReturnValue(query);
  confirm.mockResolvedValue({ error: null });
  expect((await verifyOtpAction(request)).ok).toBe(true);
  expect(await verifyOtpAction(request)).toEqual(absent);
  expect(query.eq).toHaveBeenCalledWith('id', row.id);
  expect(query.eq).toHaveBeenCalledWith('code_hash', 'digest');
  expect(query.is).toHaveBeenCalledWith('consumed_at', null);
  expect(query.gt).toHaveBeenCalledWith('expires_at', expect.any(String));
  expect(confirm).toHaveBeenCalledExactlyOnceWith('uid', { email_confirm: true });
});

it('preserves the lock when the database cannot revoke the pending code', async () => {
  read.mockResolvedValue({ data: { id: 'row', user_id: 'uid', expires_at: new Date(Date.now() + 60000).toISOString() } });
  attempt.mockResolvedValue({ available: true, lockedOut: true });
  update.mockReturnValue({ eq: async () => ({ error: { message: 'synthetic database failure' } }) });
  const result = await verifyOtpAction({ email: input.email, otp: '123456' });
  expect(result.ok).toBe(false);
  expect(reset).not.toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
  expect(JSON.stringify(result)).not.toContain('synthetic database failure');
});

it('stops before account lookup if the shared limit is reached or unavailable', async () => {
  allowVerification.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('internal'));
  expect((await verifyOtpAction({ email: input.email, otp: '123456' })).ok).toBe(false);
  expect((await verifyOtpAction({ email: input.email, otp: '123456' })).ok).toBe(false);
  expect(allowVerification).toHaveBeenCalledWith('signup', input.email);
  expect(read).not.toHaveBeenCalled();
});
