import { canViewMusicArchive } from '@/features/music-archive/access'
import { MUSIC_CLUB_ENABLED } from '@/features/music-archive/config'
import { hasAdminViewParam } from '@/lib/auth/admin-view'
import { sanitizeRedirectPath } from '@/lib/auth/safe-redirect'
import { getAuthClaimsUser,type AuthClaimsUser } from '@/utils/supabase/claims'
import {
createClient,
isAnonymousSessionError,
isInvalidRefreshTokenError,
redirectWithCookies,
} from '@/utils/supabase/middleware'
import { NextResponse,type NextRequest } from 'next/server'

const PUBLIC_ROUTES = [
  '/',
  '/login',
  '/signup',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/auth/callback',
  // Public chat: guests and authenticated users can enter. Identity (profile /
  // nickname / guest) is resolved inside the page via ChatEntryGate.
  '/chat-publico',
  // Public community profiles are readable by visitors; community RLS hides
  // private/secret content and every write still verifies the caller.
  '/comunidades',
  // Public forum spaces can be read by visitors; RLS hides private spaces and
  // every write still requires a verified account in the server action.
  '/foro',
  // Verification certificate: the artifact a QR code points to. Has to be
  // viewable by anyone (potential employer, friend) without an account.
  '/verification/certificate',
  // Cities Portal: public read by design (PDF spec, see foamy-singing-lemur).
  // Writes (follow, post, complaint) gate at the server-action layer via
  // requireUserId(); guests can browse the portal without an account.
  '/cities',
  // Badges catalog: public by design (PDF spec, badges-e-insignias). Anyone
  // can see what recognitions exist. Requesting requires auth, gated at the
  // server-action layer (requestBadge).
  '/insignias',
  // Professional services directory: public read by design (PDF spec — the
  // discovery flow starts in the public city portal directory). Creating a
  // service requires a verified professional profile, gated in the UI.
  '/professional-services',
  // Secondary platforms migrated into this app: ComídasYebaam, PerfilArtístico,
  // YebaamEscuelas. Public listing and detail pages; writes gate at the
  // server-action layer via requireSession().
  '/negocios',
  '/artistas',
  '/escuelas',
  '/programas',
  '/oportunidades',
  '/promociones',
  // Legal / normativa pages (Términos, Normas Comunitarias, Reglamento). Public
  // by design — must be readable by anyone (incl. from the signup consent links)
  // without an account, like a platform's Terms/Privacy pages.
  '/normativa',
  '/que-es-yebaam',
  // El Umbral (clave-1.pdf marketing stunt): the shared link must open for
  // anyone; pronouncing a clave gates at the server-action layer.
  '/umbral',
]

// Subset of PUBLIC_ROUTES that authenticated users (including admins) should
// also be able to use without being bounced to /feed or /admin/foros.
const AUTH_ALLOWED_PUBLIC_ROUTES = [
  '/chat-publico',
  '/comunidades',
  '/foro',
  '/verification/certificate',
  '/cities',
  '/insignias',
  '/professional-services',
  '/negocios',
  '/artistas',
  '/escuelas',
  '/programas',
  '/oportunidades',
  '/promociones',
  '/normativa',
  '/que-es-yebaam',
  '/umbral',
]

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const isMusic = pathname === '/musica' || pathname.startsWith('/musica/')
  const isMusicAdmin = pathname === '/admin/music' || pathname.startsWith('/admin/music/')

  // Music archive kill switch — when disabled, the whole module is hidden.
  // We rewrite to a synthetic 404 path so Next's not-found UI renders.
  if (!MUSIC_CLUB_ENABLED && (isMusic || isMusicAdmin)) {
    return NextResponse.rewrite(new URL('/_not-found', request.url))
  }

  const client = createClient(request)
  const { supabase, clearAuthCookies } = client

  // Identity comes from `getClaims()`, not `getUser()`: this project signs
  // access tokens with an asymmetric ES256 key, so the token is verified with
  // WebCrypto in-process and the proxy no longer pays a GoTrue round-trip on
  // every page/RSC request. Session refresh is preserved — `getClaims()` loads
  // the session through the same `__loadSession()` path `getUser()` used, which
  // still rotates the token (and therefore the `sb-*` cookies, via the SSR
  // client's `setAll`) when it is within 90 s of expiry. See the module doc in
  // `@/utils/supabase/claims` for the evidence and the revocation trade-off.
  //
  // Error handling is unchanged: a stale refresh token — common in dev after
  // swapping Supabase projects, or when a user was signed out elsewhere — can
  // still be thrown or returned, and we treat it as "anonymous" plus expire the
  // bad cookies so the browser stops resending them.
  let user: AuthClaimsUser | null = null
  try {
    const { user: claimsUser, error } = await getAuthClaimsUser(supabase)
    if (error) {
      if (isInvalidRefreshTokenError(error)) {
        clearAuthCookies()
      } else if (isAnonymousSessionError(error)) {
        // Normal case: no cookies → no user. Not an error, do not log.
        // (`getClaims()` usually reports this as `{ user: null, error: null }`
        // rather than an "Auth session missing!" error, so it stays silent
        // without even reaching this branch.)
      } else if (error.status && error.status !== 401) {
        // Genuine unexpected failure — surface it but don't crash the request.
        console.warn('[proxy] supabase.auth.getClaims returned an error')
      }
    } else {
      user = claimsUser
    }
  } catch (err) {
    if (isInvalidRefreshTokenError(err)) {
      clearAuthCookies()
    } else if (isAnonymousSessionError(err)) {
      // Normal case: no cookies → no user. Not an error, do not log.
    } else {
      console.warn('[proxy] supabase.auth.getClaims threw an unexpected error')
    }
  }

  const hasSession = Boolean(user) && !((isMusic || isMusicAdmin) && user?.isAnonymous)

  // `/` is a pure redirect target: signed-in users go to their feed, everyone
  // else to login. Handle it here, before any page renders, so we never
  // server-render the authenticated app-shell layout (Header, sidebars, music
  // players, i18n catalog) just to throw it away on redirect. That discarded
  // shell render — not the auth lookup — was the dominant Active CPU cost on
  // `/` (Vercel Observability showed `/` burning ~6x the CPU/request of
  // `/login`, which sits under the much lighter (auth) layout). Doing it here
  // also skips all role queries below for this path.
  if (pathname === '/') {
    return redirectWithCookies(new URL(hasSession ? '/feed' : '/login', request.url), client)
  }

  // `/cities` is public, while each city's news tab belongs to the private
  // Noticias module. This exception covers every city slug in one place.
  const isPrivateCityNewsRoute = /^\/cities\/[^/]+\/news(?:\/|$)/.test(pathname)
  const isPublicRoute =
    !isPrivateCityNewsRoute &&
    PUBLIC_ROUTES.some((route) =>
      route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`)
    )

  if (!hasSession && !isPublicRoute) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return redirectWithCookies(loginUrl, client)
  }

  if (isMusic) {
    return await canViewMusicArchive(supabase)
      ? client.supabaseResponse
      : redirectWithCookies(new URL('/feed', request.url), client)
  }

  const isAuthAllowedPublic =
    !isPrivateCityNewsRoute &&
    AUTH_ALLOWED_PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))

  // These public routes allow every verified user, regardless of role. Private
  // pages need platform-admin routing; delegated roles only affect /admin/**.
  if (hasSession && user && !isAuthAllowedPublic) {
    const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
    const [{ data: adminRow }, { data: forumRoleRow }, { data: musicEditorRow }] = await Promise.all([
      supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
      isAdminRoute ? supabase.from('forum_global_roles').select('role').eq('user_id', user.id).maybeSingle() : { data: null },
      isAdminRoute ? supabase.from('music_archive_editors').select('user_id').eq('user_id', user.id).maybeSingle() : { data: null },
    ])
    const isPlatformAdmin = Boolean(adminRow)
    const hasForumAccess = isPlatformAdmin || Boolean(forumRoleRow)
    const hasMusicAdminAccess = isPlatformAdmin || Boolean(musicEditorRow)

    // Explicit "ver como público" link from the admin panel (e.g. the user
    // detail's "Ver perfil público"). Without this the corral below would bounce
    // the admin straight back into /admin, so the profile never rendered.
    const isAdminView = isPlatformAdmin && hasAdminViewParam(request.nextUrl.searchParams)

    if (isPlatformAdmin && !isAdminView && !isAdminRoute && !isPublicRoute && !isAuthAllowedPublic) {
      return redirectWithCookies(new URL('/admin/foros', request.url), client)
    }

    if (isPlatformAdmin && !isAdminView && isPublicRoute && pathname !== '/' && !isAuthAllowedPublic) {
      return redirectWithCookies(new URL('/admin/foros', request.url), client)
    }

    if (!hasForumAccess && !hasMusicAdminAccess && isAdminRoute) {
      return redirectWithCookies(new URL('/feed', request.url), client)
    }

    if (hasMusicAdminAccess && !hasForumAccess && isAdminRoute && !isMusicAdmin) {
      return redirectWithCookies(new URL('/admin/music', request.url), client)
    }
  }

  if (hasSession && isPublicRoute && pathname !== '/' && !isAuthAllowedPublic) {
    const safeRedirect = sanitizeRedirectPath(request.nextUrl.searchParams.get('redirect'))
    return redirectWithCookies(new URL(safeRedirect, request.url), client)
  }

  return client.supabaseResponse
}

export const config = {
  matcher: [
    '/musica/:path*',
    '/admin/music/:path*',
    // Every matched request costs a local JWT verification (`getClaims()`)
    // plus 0–3 role queries depending on the route — so anything that isn't a
    // page must be excluded. (Before the `getClaims()` migration this was a
    // full GoTrue `getUser()` network round-trip per request; the role queries
    // are still real DB calls, so the exclusions below still matter.)
    // The previous pattern only covered six image extensions, which
    // left `.pdf`, `.avif`, `.ico`, `.woff2`, `.mp3`, `.mp4`, `.xml`, `.txt`
    // and `.json` paying full auth cost. Worse, `/sitemap.xml` and
    // `/robots.txt` aren't in PUBLIC_ROUTES, so crawlers were being 307'd to
    // /login and neither file was ever served.
    //
    // Extensions are anchored with `$` (the old pattern was unanchored, so a
    // real page at `/x.png/edit` would have skipped the proxy) and `_next`
    // replaces `_next/static|_next/image` to also cover `_next/data` and HMR.
    '/((?!api|monitoring|_next|favicon\\.ico|icon\\.png|icon\\.ico|opengraph-image|twitter-image|apple-icon|manifest\\.json|manifest\\.webmanifest|sw\\.js|sitemap\\.xml|robots\\.txt|.*\\.(?:png|jpe?g|gif|webp|svg|avif|ico|bmp|pdf|txt|xml|json|webmanifest|mp3|mp4|webm|mov|woff|woff2|ttf|otf|eot|map|ai|zip|csv)$).*)',
  ],
}
