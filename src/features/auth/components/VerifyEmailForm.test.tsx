import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import VerifyEmailForm from './VerifyEmailForm';
import { getAuthEmail, setAuthEmail } from '../services/auth-email-handoff';

const { push, resendOtp, verifyEmail } = vi.hoisted(() => ({
  push: vi.fn(), resendOtp: vi.fn(), verifyEmail: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams({ redirect: '/umbral' }),
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/features/auth/services/auth.service', () => ({ authService: { verifyEmail } }));
vi.mock('@/features/auth/store/auth.store', () => ({ useAuthStore: () => ({ resendOtp }) }));
vi.mock('@/components/auth/TurnstileWidget', () => ({ TurnstileWidget: ({ onSuccess }: { onSuccess: (token: string) => void }) => (
    <button type="button" onClick={() => onSuccess('synthetic-token')}>Completar CAPTCHA</button>
  ) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
  setAuthEmail('login', '');
  setAuthEmail('verify', '');
});

it('uses the editable address for both OTP actions and keeps the login URL free of emails', async () => {
  setAuthEmail('verify', 'primero@example.invalid');
  render(<VerifyEmailForm />);
  const email = screen.getByLabelText('login.emailLabel');
  expect(email).toHaveValue('primero@example.invalid');
  fireEvent.change(email, { target: { value: 'segundo@example.invalid' } });
  fireEvent.click(screen.getByRole('button', { name: 'Completar CAPTCHA' }));
  fireEvent.click(screen.getByRole('button', { name: 'verifyEmail.resendCta' }));
  await waitFor(() => expect(resendOtp).toHaveBeenCalledWith(expect.objectContaining({ email: 'segundo@example.invalid' })));
  fireEvent.change(screen.getByLabelText('verifyEmail.codeLabel'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'verifyEmail.submit' }));
  await waitFor(() => expect(push).toHaveBeenCalledWith('/login?verified=true&redirect=%2Fumbral'));
  expect(verifyEmail).toHaveBeenCalledWith({ email: 'segundo@example.invalid', otp: '123456' });
  expect(getAuthEmail('login')).toBe('segundo@example.invalid');
  expect(getAuthEmail('verify')).toBe('');
});
