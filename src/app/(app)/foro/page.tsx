import { getLocale, getTranslations } from 'next-intl/server'
import { listPublicSpaces } from './server/foro.server'
import ForoHeader from '@/features/foro/components/ForoHeader'
import ForumDirectory from '@/features/foro/components/ForumDirectory'
import { hasDefaultCityDescription } from '@/features/foro/utils/owner'

export async function generateMetadata() {
  const t = await getTranslations('foro')
  return {
    title: t('metadata.discoveryTitle'),
  }
}

export default async function ForoDiscoveryPage() {
  const t = await getTranslations('foro')
  const [spaces, locale] = await Promise.all([listPublicSpaces(), getLocale()])
  const collator = new Intl.Collator(locale)

  const entries = spaces.map((space) => ({
    name: space.name,
    slug: space.slug,
    ownerType: space.ownerType,
    description: hasDefaultCityDescription(space) ? null : space.description,
  })).sort((a, b) => collator.compare(a.name, b.name))

  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
      <ForoHeader title={t('discovery.title')} />
      <ForumDirectory entries={entries} />
    </div>
  )
}
