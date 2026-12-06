'use server';

import { after } from 'next/server';
import { getServiceClient } from '@/utils/supabase/server';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { validatePasswordPolicy } from '@/lib/auth/password-policy';
import {
  hashCode,
  getRemoteIp,
  consumeOtpAttempt,
  resetOtpAttempts,
} from './_otp-shared';
import {
  resolveCountryName,
  resolveStateName,
  issueOtpFor,
  isEmailExistsError,
  recoverExistingAccount,
  resendPendingSignupCode,
  signupAcknowledgement,
} from './_signup-helpers';
import { signupTermsVersion } from '@/features/legal/content/signup-terms-version.server';
import { validateSignupDetails } from '../utils/validate-signup-details';
import { isOccupationSlug } from '../constants/occupations';
import { checkRateLimit } from '@/lib/api/rate-limit';
import type {
  RegisterDTO,
  VerifyEmailRequest,
  ResendOtpRequest,
  AuthActionResult,
} from '../interfaces/auth.interfaces';

// Los errores esperados se devuelven como { ok: false, error } en lugar de
// lanzarse: Next.js redacta los mensajes de errores lanzados en Server
// Actions en producción y el usuario solo vería un error genérico.

/**
 * Ceiling on OTP verification attempts per email and per IP. Mirrors
 * `RESET_ATTEMPT_LIMIT` in password-recovery.actions.ts: `verifyOtpAction`
 * has no CAPTCHA of its own (only the signup step does), so this cheap
 * pre-gate bounds the call rate before any DB work. Generous for a human who
 * mistypes a code, nowhere near enough to walk a 6-digit space.
 */
const VERIFY_ATTEMPT_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };
const INVALID_CODE = { ok: false, error: 'Código inválido o vencido. Si lo necesitas, solicita uno nuevo.' } as const;

export async function signupWithOtpAction(userData: RegisterDTO): Promise<AuthActionResult> {
  try {
    if (!userData.email || !userData.password) {
      return { ok: false, error: 'Email y contraseña son requeridos' };
    }

    const passwordError = validatePasswordPolicy(userData.password);
    if (passwordError) {
      return { ok: false, error: passwordError };
    }

    if (!isOccupationSlug(userData.occupation)) {
      return { ok: false, error: 'Ocupación inválida o requerida' };
    }

    const detailsError = validateSignupDetails(userData);
    if (detailsError) return { ok: false, error: detailsError };
    if (userData.termsVersion !== signupTermsVersion) {
      return { ok: false, error: 'Los términos cambiaron. Actualiza la página y revísalos antes de continuar.' };
    }

    const captcha = await verifyTurnstileToken(userData.captchaToken, {
      remoteIp: await getRemoteIp(),
      expectedAction: 'signup',
    });
    if (!captcha.ok) {
      return { ok: false, error: captcha.reason };
    }

    const admin = getServiceClient();
    const email = userData.email.trim().toLowerCase();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: userData.password,
      email_confirm: false,
      app_metadata: {
        password_signup: {
          first_name: userData.firstName.trim(), last_name: userData.lastName.trim(),
          middle_name: userData.secondName, second_last_name: userData.secondLastName,
          birth_date: userData.birthDate, gender: userData.gender,
          country: resolveCountryName(userData.country),
          state: resolveStateName(userData.country, userData.state),
          city: userData.city, occupation: userData.occupation,
          terms_sha256: signupTermsVersion,
        },
      },
      user_metadata: {
        name: [userData.firstName, userData.lastName].filter(Boolean).join(' '),
      },
    });

    if (createError || !created?.user) {
      if (isEmailExistsError(createError)) {
        after(() => recoverExistingAccount(email).catch(() => console.error('[signup] delivery_failed')));
        return signupAcknowledgement;
      }
      console.error('[signup] create_user_failed');
      return { ok: false, error: 'No pudimos completar el registro. Intenta de nuevo.' };
    }

    const userId = created.user.id;

    const firstName = userData.firstName;
    after(() => issueOtpFor(userId, email, firstName).catch(() => console.error('[signup] delivery_failed')));

    return signupAcknowledgement;
  } catch {
    // Si createUser ya pasó, el reintento entra por recoverExistingAccount.
    console.error('[signup] unexpected_failure');
    return { ok: false, error: 'No pudimos completar el registro. Intenta de nuevo en unos minutos.' };
  }
}

export async function verifyOtpAction(payload: VerifyEmailRequest): Promise<AuthActionResult> {
  try {
    const emailKey = payload.email?.trim().toLowerCase();
    if (!emailKey || typeof payload.otp !== 'string' || !/^\d{6}$/.test(payload.otp)) {
      return { ok: false, error: 'Email y código son requeridos' };
    }

    // Cheap pre-gate before touching the DB — same shape as resetPasswordAction.
    const ip = await getRemoteIp();
    const byEmail = checkRateLimit(`otpverify:email:${emailKey}`, VERIFY_ATTEMPT_LIMIT);
    const byIp = ip ? checkRateLimit(`otpverify:ip:${ip}`, VERIFY_ATTEMPT_LIMIT) : { ok: true };
    if (!byEmail.ok || !byIp.ok) {
      return { ok: false, error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
    }

    const admin = getServiceClient();
    const codeHash = hashCode(payload.otp);

    const { data: row, error: selectError } = await admin
      .from('otp_codes')
      .select('id, user_id, expires_at')
      .in('email', [payload.email, emailKey])
      .eq('purpose', 'signup')
      .is('consumed_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (selectError) {
      throw new Error('OTP lookup failed');
    }
    if (!row) {
      return INVALID_CODE;
    }

    if (new Date(row.expires_at).getTime() < Date.now()) {
      await admin.from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id);
      return INVALID_CODE;
    }

    // Burn the attempt atomically BEFORE comparing the code. `otp_codes.attempts`
    // was read here and written back as `attempts + 1` below, which PostgREST
    // cannot do as a single statement — so concurrent verifications all read the
    // same value and spent one increment between them, leaving a 6-digit code
    // effectively unbounded against a parallel batch.
    const attempt = await consumeOtpAttempt(row.user_id, 'signup');
    if (attempt.lockedOut) {
      const { error } = await admin.from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id);
      if (error) throw new Error('OTP revocation failed');
      await resetOtpAttempts(row.user_id, 'signup');
      return INVALID_CODE;
    }

    const now = new Date().toISOString();
    const { data: match, error: matchError } = await admin
      .from('otp_codes')
      .update({ consumed_at: now })
      .eq('id', row.id)
      .eq('code_hash', codeHash)
      .is('consumed_at', null)
      .gt('expires_at', now)
      .select('id')
      .maybeSingle();

    if (matchError) {
      throw new Error('OTP claim failed');
    }

    if (!match) {
      return INVALID_CODE;
    }

    await resetOtpAttempts(row.user_id, 'signup');

    const { error: confirmError } = await admin.auth.admin.updateUserById(row.user_id, {
      email_confirm: true,
    });
    if (confirmError) {
      throw new Error('Email confirmation failed');
    }

    return { ok: true, message: 'Email verified.' };
  } catch {
    console.error('[verify-otp] verification_failed');
    return { ok: false, error: 'No pudimos verificar el código. Intenta de nuevo.' };
  }
}

export async function resendOtpAction(payload: ResendOtpRequest): Promise<AuthActionResult> {
  const ack = { ok: true as const, message: 'Si la cuenta necesita confirmación, recibirás un código.' };
  try {
    const captcha = await verifyTurnstileToken(payload.captchaToken, {
      remoteIp: await getRemoteIp(),
      expectedAction: 'resend-otp',
    });
    if (!captcha.ok) {
      return { ok: false, error: captcha.reason };
    }

    const email = payload.email;
    after(() => resendPendingSignupCode(email).catch(() => console.error('[resend-otp] delivery_failed')));
    return ack;
  } catch {
    console.error('[resend-otp] delivery_failed');
    return ack;
  }
}
