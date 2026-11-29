// Local password login delegates to Supabase Auth even without a local widget.
export function requiresLoginCaptcha(): boolean {
  return process.env.NODE_ENV !== 'development' || Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
}
