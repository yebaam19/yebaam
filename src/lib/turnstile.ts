import 'server-only'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const UNAVAILABLE = { ok: false, reason: 'Verificación de seguridad no disponible. Inténtalo de nuevo.' } as const
const INVALID = { ok: false, reason: 'Vuelve a completar la verificación de seguridad.' } as const

export interface VerifyTurnstileOptions {
  remoteIp?: string | null
  expectedAction: 'signup' | 'password-reset' | 'resend-otp'
}

function isAllowedHostname(hostname: unknown): boolean {
  if (typeof hostname !== 'string' || !hostname) return false
  if (process.env.VERCEL_ENV === 'preview') {
    return hostname === process.env.VERCEL_URL || hostname === process.env.VERCEL_BRANCH_URL
  }
  if (process.env.NODE_ENV === 'development') {
    return hostname === 'localhost' || hostname === '127.0.0.1'
  }

  return [
    'www.yebaam.com',
    'yebaam.com',
    'yebaam.vercel.app',
    'yebaam-yebaam19-3767s-projects.vercel.app',
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
  ].includes(hostname)
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  { remoteIp, expectedAction }: VerifyTurnstileOptions,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()
  if (!secret) return UNAVAILABLE
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) return INVALID

  const body = new URLSearchParams({ secret, response: token })
  if (remoteIp) body.set('remoteip', remoteIp)

  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return UNAVAILABLE

    const result = await response.json()
    if (result?.success !== true) return INVALID
    if (result.action !== expectedAction || !isAllowedHostname(result.hostname)) return INVALID
    return { ok: true }
  } catch {
    return UNAVAILABLE
  }
}
