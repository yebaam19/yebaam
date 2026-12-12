'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useAuthStore } from '../../store/auth.store';
import { toast } from 'sonner';
import { TurnstileWidget, type TurnstileWidgetHandle } from '@/components/auth/TurnstileWidget';
import { validatePasswordPolicy } from '@/lib/auth/password-policy';
import { sanitizeRedirectPath } from '@/lib/auth/safe-redirect';
import { setAuthEmail } from '@/features/auth/services/auth-email-handoff';
import { NameFields } from './NameFields';
import { BirthDateFields, daysInMonth } from './BirthDateFields';
import { GenderField } from './GenderField';
import { LocationFields } from './LocationFields';
import { OccupationField } from './OccupationField';
import { CredentialsFields } from './CredentialsFields';
import { isOccupationSlug } from '../../constants/occupations';

export function RegisterForm({ termsVersion }: { termsVersion: string }) {
  const router = useRouter();
  const t = useTranslations('auth');
  const searchParams = useSearchParams();
  // Where to land after the whole signup → verify → login chain (e.g. a
  // shared /umbral link). Threaded through /verify-email into /login, which
  // already honors ?redirect after sign-in.
  const redirectParam = searchParams.get('redirect');
  const { register, isLoading } = useAuthStore();
  const [error, setError] = useState('');
  const submitting = useRef(false);

  // Estado del formulario
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    birthDay: '',
    birthMonth: '',
    birthYear: '',
    gender: '',
    country: 'CO',
    state: '',
    city: '',
    occupation: '',
    acceptedTerms: false,
  });
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileWidgetHandle | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const field = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setFormData(prev => {
      const next = { ...prev, [name]: field };
      if (Number(next.birthDay) > daysInMonth(next.birthMonth, next.birthYear)) next.birthDay = '';
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting.current || isLoading) return;
    const fields = new FormData(e.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    const gender = formData.gender.toUpperCase();
    if (gender !== 'MALE' && gender !== 'FEMALE' && gender !== 'OTHER') {
      setError(t('signup.errorSelectGender'));
      return;
    }
    if (![formData.firstName, formData.lastName, formData.state, formData.city].every(v => v.trim())) {
      setError(t('signup.errorIncompleteProfile'));
      return;
    }

    if (!formData.acceptedTerms) {
      setError(t('signup.errorMustAcceptTerms'));
      return;
    }

    if (!isOccupationSlug(formData.occupation)) {
      setError(t('signup.errorSelectOccupation'));
      return;
    }

    if (password !== fields.get('confirmPassword')) {
      setError(t('signup.errorPasswordsDoNotMatch'));
      return;
    }

    if (validatePasswordPolicy(password)) {
      setError(t('signup.passwordHint'));
      return;
    }

    if (!captchaToken) {
      setError(t('errors.turnstileRequired'));
      return;
    }

    submitting.current = true;
    setError('');
    try {
      const { birthYear, birthMonth, birthDay } = formData;
      await register({
        email,
        password,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        birthDate: `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`,
        gender,
        country: formData.country,
        state: formData.state.trim(),
        city: formData.city.trim(),
        occupation: formData.occupation,
        acceptedTerms: formData.acceptedTerms,
        termsVersion,
        captchaToken,
      });
      toast.success(t('signup.successToast'));
      setAuthEmail('verify', email);
      const verifyParams = new URLSearchParams();
      if (redirectParam) verifyParams.set('redirect', sanitizeRedirectPath(redirectParam));
      router.push(verifyParams.size ? `/verify-email?${verifyParams}` : '/verify-email');
    } catch (err) {
      turnstileRef.current?.reset();
      setError((err instanceof Error && err.message) || t('signup.genericError'));
    } finally {
      setCaptchaToken(null);
      submitting.current = false;
    }
  };

  return (
    <form method="post" onSubmit={handleSubmit} onInput={() => setError('')} aria-busy={isLoading} className="space-y-4">
      {/* Nombres y Apellidos */}
      <NameFields
        firstName={formData.firstName}
        lastName={formData.lastName}
        onChange={handleChange}
      />

      {/* Fecha de nacimiento */}
      <BirthDateFields
        birthDay={formData.birthDay}
        birthMonth={formData.birthMonth}
        birthYear={formData.birthYear}
        onChange={handleChange}
      />

      {/* Género */}
      <GenderField
        gender={formData.gender}
        onChange={handleChange}
      />

      {/* Ocupación */}
      <OccupationField
        occupation={formData.occupation}
        onChange={handleChange}
      />

      <CredentialsFields />

      {/* Ubicación */}
      <LocationFields
        country={formData.country}
        state={formData.state}
        city={formData.city}
        onChange={handleChange}
      />

      {/* Términos y condiciones */}
      <div className="pt-2">
        <label className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed cursor-pointer">
          <input
            type="checkbox"
            name="acceptedTerms"
            checked={formData.acceptedTerms}
            onChange={handleChange}
            required
            className="mt-0.5 w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
          />
          <span>
            {t('signup.acceptTermsBefore')}{' '}
            <a href="/normativa/terminos" target="_blank" rel="noopener noreferrer" className="text-green-600 hover:underline">{t('signup.acceptTermsLink')}</a>
            {' '}{t('signup.acceptTermsMiddle')}{' '}
            <a href="/normativa/terminos#parte-vi-politica-de-privacidad-extendida" target="_blank" rel="noopener noreferrer" className="text-green-600 hover:underline">{t('signup.acceptPrivacyLink')}</a>
          </span>
        </label>
        <p className="mt-2 text-[11px] text-gray-500 leading-relaxed">
          {t('signup.afterSignupInfo')}
        </p>
      </div>

      {/* Cloudflare Turnstile — verifies the request before signupWithOtpAction runs */}
      <TurnstileWidget
        ref={turnstileRef}
        action="signup"
        onSuccess={setCaptchaToken}
        onExpire={() => setCaptchaToken(null)}
        onError={() => setCaptchaToken(null)}
      />

      {/* Error message */}
      {error && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={isLoading || !captchaToken}
        className="w-full py-3 px-4 bg-yellow-500 hover:bg-yellow-600 disabled:bg-gray-400 text-white font-semibold text-base rounded-lg transition-all shadow-md hover:shadow-lg disabled:cursor-not-allowed disabled:shadow-none"
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            {t('signup.submitting')}
          </span>
        ) : (
          t('signup.submit')
        )}
      </button>
    </form>
  );
}
