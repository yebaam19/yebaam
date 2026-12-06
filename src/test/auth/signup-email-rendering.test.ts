import { expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('resend', () => ({
  Resend: class { emails = { send }; },
}));

it('renders a profile name as text in the verification email', async () => {
  vi.stubEnv('RESEND_API_KEY', 'test-only');
  try {
    const { sendOtpEmail, sendPasswordResetEmail } = await import('@/services/email/resend.service');
    await sendOtpEmail({ to: 'person@example.invalid', code: '123456', firstName: "O'Neill & <b>Ada</b>" });
    const [message] = send.mock.calls[0];
    expect(message.html).toContain('O&#39;Neill &amp; &lt;b&gt;Ada&lt;/b&gt;');
    expect(message.text).toContain("O'Neill & <b>Ada</b>");
    expect(message.to).toBe('person@example.invalid');
    await sendPasswordResetEmail({ to: 'person@example.invalid', code: '123456' });
    for (const [email] of send.mock.calls) {
      expect(email.subject).not.toContain('123456');
      expect(email.text).toContain('123456');
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
