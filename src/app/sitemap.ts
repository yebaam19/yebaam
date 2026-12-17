import type { MetadataRoute } from 'next';
import { getPublicServerClient } from '@/utils/supabase/public-server';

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
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // Dynamic public content. Best-effort: if the DB is unreachable (e.g. a
  // build without env), ship the static entries instead of failing the route.
  try {
    const client = getPublicServerClient();
    const [cities, businesses, services] = await Promise.all([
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

    addEntries(cities.data, (slug) => `/cities/${slug}`, 'weekly');
    addEntries(businesses, (slug) => `/negocios/${slug}`, 'weekly');
    addEntries(services.data, (slug) => `/professional-services/${slug}`, 'weekly');
  } catch (err) {
    console.warn('[sitemap] dynamic entries skipped:', err);
  }

  return entries;
}
