import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RegisterForm } from './index';

const register = vi.fn();
vi.mock('../../store/auth.store', () => ({
  useAuthStore: () => ({ register, isLoading: false, error: 'old login error' }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/components/auth/TurnstileWidget', () => ({
  TurnstileWidget: ({ onSuccess }: { onSuccess: (token: string) => void }) => (
    <button type="button" onClick={() => onSuccess('token')}>CAPTCHA</button>
  ),
}));

beforeEach(() => {
  register.mockReset();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
});
afterEach(() => vi.unstubAllGlobals());

function change(name: string, value: string) {
  fireEvent.change(screen.getByLabelText('signup.' + name), { target: { value } });
}

it('clears invalid days on month and leap year changes', async () => {
  render(<RegisterForm termsVersion="1" />);
  await screen.findByLabelText('signup.stateLabelRegion');
  change('dayPlaceholder', '31');
  change('monthPlaceholder', '2');
  const day = screen.getByLabelText('signup.dayPlaceholder');
  expect(day).toHaveValue('');
  change('yearPlaceholder', '2000');
  change('dayPlaceholder', '29');
  expect(day).toHaveValue('29');
  change('yearPlaceholder', '2001');
  expect(day).toHaveValue('');
});

it('requires an explicit choice and only sends one registration per challenge', async () => {
  register.mockRejectedValueOnce(new Error('Intenta de nuevo'));
  render(<RegisterForm termsVersion="1" />);
  await screen.findByLabelText('signup.stateLabelRegion');
  expect(screen.queryByText('old login error')).toBeNull();
  change('firstNamePlaceholder', 'Ana');
  change('lastNamePlaceholder', 'Pérez');
  change('dayPlaceholder', '15');
  change('monthPlaceholder', '4');
  change('yearPlaceholder', '2000');
  change('occupationLabel', 'programador');
  change('stateLabelRegion', 'Cauca');
  change('cityLabel', 'Popayán');
  change('emailLabel', 'ana@example.com');
  change('passwordLabel', 'Password123');
  change('confirmPasswordLabel', 'Password123');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('CAPTCHA'));
  const form = screen.getByText('signup.submit').closest('form')!;
  expect(form.checkValidity()).toBe(false);
  fireEvent.submit(form);
  expect(register).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('signup.genderOther'));
  expect(form.checkValidity()).toBe(true);
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(register).toHaveBeenCalledOnce();
  expect(register).toHaveBeenCalledWith(expect.objectContaining({
    gender: 'OTHER', birthDate: '2000-04-15', captchaToken: 'token',
  }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Intenta de nuevo');
  expect(screen.getByText('signup.submit')).toBeDisabled();
});
