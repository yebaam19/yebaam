import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The proxy and getCachedAuthUser() use getClaims() to verify ES256 access
 * tokens locally. In @supabase/auth-js 2.121.0, GoTrueClient caches signing
 * keys for ten minutes per storage key. When local verification is unavailable
 * (for example, a symmetric signing key), it calls getUser(token).
 *
 * Calling getClaims() without a token loads the session and refreshes it when
 * less than 90 seconds remain. @supabase/ssr handles TOKEN_REFRESHED and
 * persists the rotated cookies through setAll.
 *
 * Local verification can accept an already issued token until it expires.
 * Keep getUser() for operations that require a current Auth record, including
 * account deletion and admin mutations. Enforce permissions through RLS and
 * live role lookups.
 */

/**
 * Structural slice of the Supabase client we need. Typed this way so both the
 * proxy's `createServerClient` (edge) and `getServerClient()` (node) satisfy it
 * without dragging generic `Database` parameters through the signature.
 */
type ClaimsCapableClient = { auth: Pick<SupabaseClient['auth'], 'getClaims'> };

type GetClaimsResponse = Awaited<ReturnType<SupabaseClient['auth']['getClaims']>>;

/** `AuthError`, derived from the installed client so it can't drift. */
export type AuthClaimsError = NonNullable<GetClaimsResponse['error']>;

/**
 * The subset of a Supabase `User` that is actually present in the access token.
 *
 * Deliberately narrower than `@supabase/supabase-js`'s `User`: fields that only
 * exist on the `auth.users` row (`created_at`, `updated_at`, `identities`,
 * `email_confirmed_at`, `last_sign_in_at`, `factors`, …) are NOT JWT claims, so
 * a caller that needs one of those must stay on `getUser()`.
 */
export type AuthClaimsUser = {
  /** JWT `sub` claim — the `auth.users.id`. */
  id: string;
  email: string | null;
  phone: string | null;
  /** Postgres role the token authorizes (`authenticated`, `anon`, …). */
  role: string | null;
  /** `session_id` claim — identifies the login session, not the user. */
  sessionId: string | null;
  isAnonymous: boolean;
  appMetadata: Record<string, unknown>;
  userMetadata: Record<string, unknown>;
  /** `exp` claim, unix seconds. Useful for reasoning about revocation lag. */
  expiresAt: number | null;
};

export type AuthClaimsResult = {
  user: AuthClaimsUser | null;
  /**
   * `null` in two distinct cases: a verified user (`user` set) and a plain
   * anonymous request (`user` null). `getClaims()` returns `{ data: null,
   * error: null }` when there is no session at all — unlike `getUser()`, which
   * returns an "Auth session missing!" error for the same situation. Callers
   * must therefore NOT treat `user === null` as an error condition.
   */
  error: AuthClaimsError | null;
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : null;

/**
 * Verify the caller's access token locally and map its claims onto the small
 * user shape the rest of the app reads. Does not swallow throws — the proxy
 * needs to distinguish a thrown invalid-refresh-token from a returned one.
 */
export async function getAuthClaimsUser(
  client: ClaimsCapableClient,
): Promise<AuthClaimsResult> {
  const { data, error } = await client.auth.getClaims();
  if (error) return { user: null, error };

  const claims = data?.claims;
  const id = asString(claims?.sub);
  // No session, or a token without a subject — anonymous, and not an error.
  if (!claims || !id) return { user: null, error: null };

  return {
    user: {
      id,
      email: asString(claims.email),
      phone: asString(claims.phone),
      role: asString(claims.role),
      sessionId: asString(claims.session_id),
      isAnonymous: claims.is_anonymous === true,
      appMetadata: asRecord(claims.app_metadata),
      userMetadata: asRecord(claims.user_metadata),
      expiresAt: typeof claims.exp === 'number' ? claims.exp : null,
    },
    error: null,
  };
}
