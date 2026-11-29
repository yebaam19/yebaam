import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'
import Link from 'next/link'
import { requireSession } from '@/lib/auth'
import { getFollowedBusinesses } from '@/features/comidas/server/engagement.server'
import { BusinessCard } from '@/features/comidas/components/public/BusinessCard'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('businesses.foodDetail')
  return { title: t('followedTitle'), description: t('followedDescription') }
}

export default async function MisSeguidosPage() {
  await requireSession()
  const t = await getTranslations('businesses.foodDetail')
  const businesses = await getFollowedBusinesses().catch(() => null)
  if (!businesses) {
    return <main className="p-8">
      <h1>{t('followedTitle')}</h1>
      <p role="status">{t('followedError')}</p>
      <Link href="/negocios">{t('backDirectory')}</Link>
    </main>
  }

  return (
    <main className="min-h-screen bg-white">
      {/* Header */}
      <section
        className="relative overflow-hidden px-4 py-12"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% -10%, rgb(22,164,76,0.18) 0%, transparent 70%), rgb(240,252,245)',
        }}
      >
        <div className="mx-auto max-w-4xl">
          <Link
            href="/negocios"
            className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:underline"
          >
            ← {t('allBusinesses')}
          </Link>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-neutral-900 sm:text-4xl">
            {t('followedTitle')}
          </h1>
          <p className="mt-2 text-base text-neutral-500">
            {businesses.length > 0
              ? t('followCount', { count: businesses.length })
              : t('followEmpty')}
          </p>
        </div>
      </section>

      {/* Grid */}
      <section className="mx-auto max-w-7xl px-4 py-8">
        {businesses.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <span className="text-5xl">🍽️</span>
            <p className="text-lg font-semibold text-neutral-700">
              {t('followEmpty')}
            </p>
            <p className="max-w-sm text-sm text-neutral-500">
              {t('followHint')}
            </p>
            <Link
              href="/negocios"
              className="mt-2 rounded-full bg-primary-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-800"
            >
              {t('explore')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((b) => (
              <BusinessCard key={b.id} business={b} isAuthenticated isFollowed />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
