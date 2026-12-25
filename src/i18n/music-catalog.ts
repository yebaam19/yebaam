// The feed uses only the shared shell, including stories and the global player.
// Music and the other sections load from separate versioned assets.
export const MUSIC_SHELL_NAMESPACES = [
  'avatar', 'chat', 'common', 'feed', 'friendships', 'header', 'nav',
  'notification', 'player', 'profile', 'search', 'stories', 'verification',
] as const;

export interface MusicCatalogAssets {
  shell: string;
  music: string;
  blogs: string;
  additional: string;
}

export function catalogScope(pathname: string | null) {
  if (pathname === '/feed') return 'shell';
  if (pathname === '/musica' || pathname === '/musica/buscar' ||
      pathname === '/musica/albumes' || /^\/musica\/albumes\/[^/]+$/.test(pathname ?? '')) return 'music';
  if (pathname === '/musica/blog') return 'blogs';
  return 'all';
}

export const PUBLIC_PAGE_NAMESPACES = ['auth', 'avatar', 'common', 'landing', 'legal'] as const;

const publicPages = new Set([
  '/login', '/signup', '/forgot-password', '/reset-password', '/verify-email',
  '/que-es-yebaam', '/normativa', '/normativa/terminos', '/normativa/normas-comunitarias', '/normativa/reglamento',
]);

export function usesPublicPageMessages(pathname: string | null) {
  return pathname !== null && publicPages.has(pathname);
}
