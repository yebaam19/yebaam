import type { MetadataRoute } from 'next';
import { getPublicServerClient } from '@/utils/supabase/public-server';
import { MUSIC_CLUB_ENABLED } from '@/features/music-archive/config';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.yebaam.com';

/**
 * Public, anonymously reachable surfaces (see PUBLIC_ROUTES in src/proxy.ts).
 * `/` and `/normativa` are deliberately absent — both redirect, which makes
 * them bad sitemap entries.
 */
const STATIC_PATHS = [
  '/login',
  '/signup',
  '/que-es-yebaam',
  '/comunidades',
  '/foro',
  '/musica',
  '/musica/albumes',
  '/musica/clubes',
  '/musica/blog',
  '/musica/acerca',
  '/cities',
  '/insignias',
  '/professional-services',
  '/negocios',
  '/artistas',
  '/escuelas',
  '/programas',
  '/oportunidades',
  '/promociones',
  '/normativa/terminos',
  '/normativa/normas-comunitarias',
  '/normativa/reglamento',
];

/** Cap per content type — well under the 50k-URL sitemap limit. */
const MAX_ROWS = 5000;

type SitemapRow = { slug: string; created_at?: string | null; updated_at?: string | null };

// The public directory reads comidas through this RPC. public.businesses is a legacy catalog.
async function listBusinessRows(client: ReturnType<typeof getPublicServerClient>) {
  const rows: SitemapRow[] = [];
  const pageSize = 100;
  for (let page = 1; page <= MAX_ROWS / pageSize; page++) {
    const { data, error } = await client.rpc('get_businesses', {
      p_category: null, p_city: null, p_search: null, p_page: page, p_limit: pageSize,
    });
    if (error) {
      console.warn('[sitemap] public business directory:', error.code);
      break;
    }
    const batch: SitemapRow[] = data?.data ?? [];
    rows.push(...batch);
    if (!batch.length || (typeof data?.count === 'number' && rows.length >= data.count)) break;
    if (typeof data?.count !== 'number' && batch.length < pageSize) break;
  }
  return rows;
}

export const revalidate = 86400; // regenerate at most once a day

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: path === '/musica' ? 'daily' : 'weekly',
    priority: path === '/musica' ? 1 : 0.7,
  }));

  // Dynamic public content. Best-effort: if the DB is unreachable (e.g. a
  // build without env), ship the static entries instead of failing the route.
  try {
    const client = getPublicServerClient();
    const [albums, artists, cities, businesses, services, blogs, labels, musicClubs] =
      await Promise.all([
        client
          .from('music_albums')
          .select('slug, created_at')
          .order('created_at', { ascending: false })
          .limit(MAX_ROWS),
        client
          .from('music_artists')
          .select('slug, updated_at')
          .order('updated_at', { ascending: false })
          .limit(MAX_ROWS),
        client
          .from('cities')
          .select('slug, updated_at')
          .order('updated_at', { ascending: false })
          .limit(MAX_ROWS),
        listBusinessRows(client),
        client
          .from('professional_services')
          .select('slug, updated_at')
          .eq('status', 'ACTIVE')
          .eq('visibility', 'PUBLIC')
          .order('updated_at', { ascending: false })
          .limit(MAX_ROWS),
        client
          .from('blogs')
          .select('slug, updated_at')
          .order('updated_at', { ascending: false })
          .limit(MAX_ROWS),
        client
          .from('music_labels')
          .select('slug, created_at')
          .order('created_at', { ascending: false })
          .limit(MAX_ROWS),
        // /musica/clubes/[slug] inner-joins music_genres, so only clubs with a
        // genre resolve there; private/affiliation clubs are not public surfaces.
        client
          .from('clubs')
          .select('slug, updated_at')
          .eq('category', 'MUSICA')
          .eq('privacy', 'PUBLIC')
          .not('music_genre_id', 'is', null)
          .order('updated_at', { ascending: false })
          .limit(MAX_ROWS),
      ]);

    const addEntries = (
      rows: SitemapRow[] | null,
      toPath: (slug: string) => string,
      changeFrequency: 'weekly' | 'monthly' = 'monthly',
    ) => {
      for (const row of rows ?? []) {
        if (!row.slug) continue;
        entries.push({
          url: `${siteUrl}${toPath(encodeURIComponent(row.slug))}`,
          lastModified: row.updated_at ?? row.created_at ?? undefined,
          changeFrequency,
          priority: 0.6,
        });
      }
    };

    addEntries(albums.data, (slug) => `/musica/albumes/${slug}`);
    addEntries(artists.data, (slug) => `/musica/artistas/${slug}`);
    addEntries(cities.data, (slug) => `/cities/${slug}`, 'weekly');
    addEntries(businesses, (slug) => `/negocios/${slug}`, 'weekly');
    addEntries(services.data, (slug) => `/professional-services/${slug}`, 'weekly');
    addEntries(blogs.data, (slug) => `/musica/blog/${slug}`, 'weekly');
    addEntries(labels.data, (slug) => `/musica/sellos/${slug}`);
    addEntries(musicClubs.data, (slug) => `/musica/clubes/${slug}`, 'weekly');
  } catch (err) {
    console.warn('[sitemap] dynamic entries skipped:', err);
  }

  return MUSIC_CLUB_ENABLED ? entries : entries.filter(({ url }) => !new URL(url).pathname.startsWith('/musica'));
}
