'use server';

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
        return await recoverExistingAccount(email);
      }
      console.error('[signup] createUser failed:', createError?.message);
      return { ok: false, error: 'No pudimos completar el registro. Intenta de nuevo.' };
    }

    const userId = created.user.id;

    await issueOtpFor(userId, email, userData.firstName);

    return signupAcknowledgement;
  } catch (err) {
    // Si createUser ya pasó, el reintento entra por recoverExistingAccount.
    console.error('[signup] unexpected error:', err);
    return { ok: false, error: 'No pudimos completar el registro. Intenta de nuevo en unos minutos.' };
  }
}

export async function verifyOtpAction(payload: VerifyEmailRequest): Promise<AuthActionResult> {
  try {
    const emailKey = payload.email?.trim().toLowerCase();
    if (!emailKey || !payload.otp) {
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
      .select('id, user_id, email, expires_at, consumed_at, attempts')
      .in('email', [payload.email, emailKey])
      .eq('purpose', 'signup')
      .is('consumed_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (selectError) {
      return { ok: false, error: selectError.message || 'Error al verificar el código' };
    }
    if (!row) {
      return { ok: false, error: 'No hay un código pendiente para este email' };
    }

    if (new Date(row.expires_at).getTime() < Date.now()) {
      await admin.from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id);
      return { ok: false, error: 'El código expiró. Solicita uno nuevo.' };
    }

    // Burn the attempt atomically BEFORE comparing the code. `otp_codes.attempts`
    // was read here and written back as `attempts + 1` below, which PostgREST
    // cannot do as a single statement — so concurrent verifications all read the
    // same value and spent one increment between them, leaving a 6-digit code
    // effectively unbounded against a parallel batch.
    const attempt = await consumeOtpAttempt(row.user_id, 'signup');
    if (attempt.lockedOut) {
      await admin.from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id);
      await resetOtpAttempts(row.user_id, 'signup');
      return { ok: false, error: 'Demasiados intentos. Solicita un nuevo código.' };
    }

    const { data: match, error: matchError } = await admin
      .from('otp_codes')
      .select('id')
      .eq('id', row.id)
      .eq('code_hash', codeHash)
      .maybeSingle();

    if (matchError) {
      return { ok: false, error: matchError.message || 'Error al verificar el código' };
    }

    if (!match) {
      return { ok: false, error: 'Código inválido' };
    }

    await admin.from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id);
    await resetOtpAttempts(row.user_id, 'signup');

    const { error: confirmError } = await admin.auth.admin.updateUserById(row.user_id, {
      email_confirm: true,
    });
    if (confirmError) {
      return { ok: false, error: confirmError.message || 'Error al confirmar el email' };
    }

    return { ok: true, message: 'Email verified.' };
  } catch (err) {
    console.error('[verify-otp] unexpected error:', err);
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

    const admin = getServiceClient();

    const { data: existing, error: existingError } = await admin
      .from('otp_codes')
      .select('user_id')
      .in('email', [payload.email, payload.email.trim().toLowerCase()])
      .eq('purpose', 'signup')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existingError) {
      console.error('[resend-otp] lookup_failed');
      return ack;
    }
    if (!existing) {
      return ack;
    }

    const { data: userLookup, error: userError } = await admin.auth.admin.getUserById(existing.user_id);
    if (userError || !userLookup?.user) {
      return ack;
    }
    if (userLookup.user.email_confirmed_at) {
      return ack;
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('first_name')
      .eq('id', existing.user_id)
      .maybeSingle();

    await issueOtpFor(existing.user_id, payload.email.trim().toLowerCase(), profile?.first_name ?? null);

    return ack;
  } catch {
    console.error('[resend-otp] delivery_failed');
    return ack;
  }
}
