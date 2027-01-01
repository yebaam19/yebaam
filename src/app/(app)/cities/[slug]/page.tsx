import { publishedRevision } from '@/features/cities/server/pricing.server'
import Link from 'next/link'
import { pricingAccess } from '@/features/admin/server/city-pricing'
import { Suspense } from 'react'
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { CityAboutCard } from '@/features/cities/components/portal/CityAboutCard'
import { CityPortalCover } from '@/features/cities/components/portal/CityPortalCover'
import { CityPortalGrid } from '@/features/cities/components/portal/CityPortalGrid'
import { CityPortalGridSkeleton } from '@/features/cities/components/portal/CityPortalGridSkeleton'
import { CityPortalSidebar } from '@/features/cities/components/portal/CityPortalSidebar'
import { CityPortalSidebarSkeleton } from '@/features/cities/components/portal/CityPortalSidebarSkeleton'
import { getCityBySlug } from '@/features/cities/server/city.server'
import { fetchIsFollowing } from '@/features/cities/server/followers.server'
import { getCachedAuthUser } from '@/features/auth/actions/auth.actions'
import { getServerClient } from '@/utils/supabase/server'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const city = await getCityBySlug(slug)
  const t = await getTranslations('cities')

  const cityName = city?.name ?? slug

  return {
    title: t('metadata.detailTitle', { city: cityName }),
    description: t('metadata.detailDescription', { city: cityName }),
    openGraph: {
      title: t('metadata.detailOgTitle', { city: cityName }),
      description: t('metadata.detailOgDescription', { city: cityName }),
      type: 'website',
    },
  }
}

/**
 * Portal de la Ciudad — `/cities/[slug]`.
 *
 * Layout mirrors `docs/cities-reference/city.png`:
 *  - Full-width cover up top (eager, no Suspense)
 *  - 2-column body:
 *      - main column (col-span-2): "Explora <city>" picture-card grid over
 *        the available city destinations (Cloudflare thumbnail or brand
 *        gradient and icon fallback)
 *      - right rail (col-span-1): facts + trending (Suspense-streamed)
 *
 * The only client component on this page is `<FollowCityButton>` (inside the
 * cover) — that is what keeps the Lighthouse Performance budget healthy.
 */
export default async function CityPortalPage({ params }: Props) {
  const { slug } = await params
  const [city, user, client] = await Promise.all([
    getCityBySlug(slug),
    getCachedAuthUser(),
    getServerClient(),
  ])
  if (!city) notFound()

  const isFollowing = await fetchIsFollowing(client, city.id, user?.id ?? null)

  const t = await getTranslations('cities.portal')

  return (
    <div className="space-y-6">
      <CityPortalCover city={city} isFollowing={isFollowing} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <CityAboutCard cityName={city.name} description={city.description} />

          <header className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold text-neutral-900 sm:text-2xl dark:text-neutral-100">
              {t('discoverHeading', { city: city.name })}
            </h2>
            <Suspense fallback={null}>
              <PublicPricingLink city={city} />
            </Suspense>
            {user && !user.isAnonymous && (
              <Suspense fallback={null}>
                <PricingLink city={city} />
              </Suspense>
            )}
          </header>

          {user && !user.isAnonymous && (
            <Link className="text-sm underline" href={{ pathname: `/cities/${city.slug}/planes/solicitudes` }}>
              Mis solicitudes de planes y servicios
            </Link>
          )}

          <Suspense fallback={<CityPortalGridSkeleton />} key={city.id}>
            <CityPortalGrid citySlug={slug} />
          </Suspense>
        </section>

        <Suspense fallback={<CityPortalSidebarSkeleton />} key={`sidebar-${city.id}`}>
          <CityPortalSidebar city={city} />
        </Suspense>
      </div>
    </div>
  )
}

async function PricingLink({ city }: { city: { id: string; slug: string } }) {
  const manager = await pricingAccess(city.id).catch(() => null)
  if (!manager) return null
  return (
    <Link className="text-sm font-medium underline" href={{ pathname: `/cities/${city.slug}/tarifas` }}>
      Editar planes y servicios
    </Link>
  )
}

async function PublicPricingLink({ city }: { city: { id: string; slug: string } }) {
  if (!await publishedRevision(city.id).catch(() => 0)) return null
  return (
    <Link className="text-sm font-medium underline" href={{ pathname: `/cities/${city.slug}/planes` }}>
      Planes y servicios
    </Link>
  )
}
