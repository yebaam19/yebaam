// Include the authenticated sidebars, chat tray and global player as well as
// the guest header. The music namespace itself is a separate immutable asset.
export const MUSIC_SHELL_NAMESPACES = [
  'avatar', 'chat', 'common', 'feed', 'friendships', 'header', 'nav',
  'notification', 'player', 'profile', 'search', 'verification',
] as const;

export interface MusicCatalogAssets {
  music: string;
  blogs: string;
  additional: string;
}

export function catalogScope(pathname: string | null) {
  if (pathname === '/musica' || pathname === '/musica/buscar' ||
      pathname === '/musica/albumes' || /^\/musica\/albumes\/[^/]+$/.test(pathname ?? '')) return 'music';
  if (pathname === '/musica/blog') return 'blogs';
  return 'all';
}
