import type { Route } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getSpaceBoard, getSpaceOwnerBackLink, isSpaceAdmin } from '../server/foro.server'
import { getCommunityProfileCapabilities } from '@/features/communities/server/community-plan.server'
import { ForumReportsEntry } from '@/features/foro/components/ForumReportsEntry'
import SpaceBoard from '@/features/foro/components/SpaceBoard'
import Link from 'next/link'
import { ArrowLeft, MapPin } from 'lucide-react'
import { CityCover } from '@/features/cities/components/CitiesHero'
import { getOwnerMeta } from '@/features/foro/utils/owner'
import { Badge } from '@/ui/Badge'
import { Button } from '@/ui/Button'

interface PageProps {
  params: Promise<{ spaceSlug: string }>
}

export default async function SpacePage({ params }: PageProps) {
  const { spaceSlug } = await params
  const t = await getTranslations('foro')
  const result = await getSpaceBoard(spaceSlug)
  if (!result) notFound()
  const { space, categories } = result
  const [userIsAdmin, ownerBack, canReviewReports] = await Promise.all([
    isSpaceAdmin(space.id),
    getSpaceOwnerBackLink(space),
    space.ownerType === 'community' && getCommunityProfileCapabilities(space.ownerId).then((c) => c.moderation),
  ])
  const city = space.ownerType === 'city'
  const owner = getOwnerMeta(space.ownerType)
  const defaultDescription = city && space.visibility === 'public'
    && space.description === `Foros públicos de ${space.name}`
  const heading = (
    <header className={city ? 'relative flex min-h-40 flex-col items-start justify-end gap-2 px-5 py-6 text-white sm:min-h-48 sm:px-8 sm:py-7' : 'space-y-2'}>
      <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
        {ownerBack ? (
          <Link href={ownerBack.href as Route} className="inline-flex items-center gap-1.5 hover:underline">
            {city ? <MapPin aria-hidden size={16} /> : <ArrowLeft aria-hidden size={16} />}
            {city && ownerBack.label === space.name ? t('space.viewCity') : ownerBack.label}
          </Link>
        ) : owner.label}
        {space.visibility !== 'public' && (
          <Badge color="amber">
            {space.visibility === 'private' ? t('space.visibilityPrivate') : t('space.visibilitySecret')}
          </Badge>
        )}
      </div>
      <h1 className="text-balance text-2xl font-bold tracking-tight wrap-anywhere sm:text-4xl">
        {defaultDescription ? t('space.cityTitle', { name: space.name }) : space.name}
      </h1>
      {!defaultDescription && space.description && <p className="max-w-2xl text-sm leading-relaxed wrap-anywhere">{space.description}</p>}
    </header>
  )

  return (
    <div className="container mx-auto max-w-5xl space-y-5 px-4 py-5 sm:py-6">
      <nav className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/foro" className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-primary-800 dark:text-neutral-300 dark:hover:text-primary-300">
          <ArrowLeft aria-hidden size={16} /> {t('crumbs.foros')}
        </Link>
        {(userIsAdmin || canReviewReports) && (
          <div className="flex flex-wrap gap-2">
            {canReviewReports && <ForumReportsEntry communityId={space.ownerId} />}
            {userIsAdmin && (
              <Button href={`/foro/${space.slug}/admin` as Route} outline>{t('space.manage')}</Button>
            )}
          </div>
        )}
      </nav>
      {city ? <CityCover backgroundImageUrl={ownerBack?.cover}>{heading}</CityCover> : heading}
      <SpaceBoard space={space} categories={categories} />
    </div>
  )
}
