import { useFormatter, useTranslations } from 'next-intl'
import { getTranslations, getFormatter } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { requireSession } from '@/lib/auth'
import { getBusinessById } from '@/features/comidas/server/business.server'
import { fetchBusinessAnalytics } from '@/features/comidas/server/stats.server'
import { PageHeader } from '@/features/comidas/components/admin/shared/PageHeader'

interface Props {
  params: Promise<{ businessId: string }>
}

function MetricCard({
  label, total, week, prevWeek, suffix,
}: {
  label: string
  total: number
  week: number
  prevWeek?: number
  suffix?: string
}) {
  const t = useTranslations('businesses.directoryManagement')
  const format = useFormatter()
  const change = prevWeek ? (week - prevWeek) / prevWeek : null
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-neutral-500">{label}</p>
      <p className="mt-2 text-4xl font-black tracking-tight text-neutral-950">
        {format.number(total)}{suffix}
      </p>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-neutral-400">
          {week > 0 ? t('thisWeekCount', { count: week }) : t('none')}
        </span>
        {change !== null && change !== 0 && (
          <span className={[
            'rounded-full px-2.5 py-0.5 text-xs font-semibold',
            change > 0 ? 'bg-green-100 text-green-700' : 'bg-red-50 text-red-600',
          ].join(' ')}>
            {t('change', { delta: format.number(change, { style: 'percent', signDisplay: 'always' }) })}
          </span>
        )}
      </div>
    </div>
  )
}

function RatingCard({ total, avgRating, week }: { total: number; avgRating: number; week: number }) {
  const t = useTranslations('businesses.directoryManagement')
  const format = useFormatter()
  const stars = Math.round(avgRating)
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-neutral-500">{t('reviews')}</p>
      <div className="mt-2 flex items-end gap-3">
        <p className="text-4xl font-black tracking-tight text-neutral-950">
          {format.number(total)}
        </p>
        {avgRating > 0 && (
          <div className="mb-1 flex items-center gap-1.5">
            <div className="flex" aria-label={t('stars', { value: avgRating })}>
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className={i < stars ? 'text-amber-400' : 'text-neutral-200'}
                >
                  ★
                </span>
              ))}
            </div>
            <span className="text-sm font-semibold text-neutral-700">{avgRating}</span>
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-neutral-400">
        {week > 0 ? t('thisWeekCount', { count: week }) : t('noReview')}
      </p>
    </div>
  )
}

function GrowthBar({ label, week, prevWeek }: { label: string; week: number; prevWeek: number }) {
  const t = useTranslations('businesses.directoryManagement')
  const maxVal = Math.max(week, prevWeek, 1)
  const thisW = Math.round((week / maxVal) * 100)
  const lastW = Math.round((prevWeek / maxVal) * 100)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-neutral-700">{label}</span>
        <span className="text-neutral-400">
          {t('week')}: <strong className="text-neutral-900">{week}</strong>
          {' · '}
          {t('previous')}: <strong className="text-neutral-500">{prevWeek}</strong>
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex h-2 overflow-hidden rounded-full bg-neutral-100">
          <div
            className="rounded-full bg-primary-500 transition-all"
            style={{ width: `${thisW}%` }}
          />
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-neutral-100">
          <div
            className="rounded-full bg-neutral-300 transition-all"
            style={{ width: `${lastW}%` }}
          />
        </div>
      </div>
    </div>
  )
}

export default async function AdminAnalyticsPage({ params }: Props) {
  await requireSession()
  const t = await getTranslations('businesses.directoryManagement')
  const { businessId } = await params

  const [business, analytics] = await Promise.all([
    getBusinessById(businessId),
    fetchBusinessAnalytics(businessId),
  ])
  if (!business) notFound()

  const format = await getFormatter()
  const totalEngagement =
    analytics.follows.total + analytics.likes.total + analytics.customers.total

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader
        title={t('stats')}
        subtitle={business.name}
      />

      {/* Hero — totales */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
        <div className="col-span-2 sm:col-span-2 rounded-2xl border border-primary-200 bg-primary-50 p-6 shadow-sm">
          <p className="text-sm font-medium text-primary-700">{t('engagement')}</p>
          <p className="mt-2 text-5xl font-black tracking-tight text-primary-900">
            {format.number(totalEngagement)}
          </p>
          <p className="mt-2 text-xs text-primary-600">
            {t('details')}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-neutral-500">{t('postsLabel')}</p>
          <p className="mt-2 text-4xl font-black tracking-tight text-neutral-950">
            {format.number(analytics.posts.total)}
          </p>
          <p className="mt-2 text-xs text-neutral-400">
            {analytics.posts.week > 0 ? t('thisWeekCount', { count: analytics.posts.week }) : t('noPosts')}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-neutral-500">{t('customers')}</p>
          <p className="mt-2 text-4xl font-black tracking-tight text-neutral-950">
            {format.number(analytics.customers.total)}
          </p>
          <p className="mt-2 text-xs text-neutral-400">
            {analytics.customers.week > 0 ? t('thisWeekCount', { count: analytics.customers.week }) : t('noNew')}
          </p>
        </div>
      </div>

      {/* Métricas individuales */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-8">
        <MetricCard
          label={t('followers')}
          total={analytics.follows.total}
          week={analytics.follows.week}
          prevWeek={analytics.follows.prev_week}
        />
        <MetricCard
          label={t('likes')}
          total={analytics.likes.total}
          week={analytics.likes.week}
          prevWeek={analytics.likes.prev_week}
        />
        <RatingCard
          total={analytics.reviews.total}
          avgRating={analytics.reviews.avg_rating}
          week={analytics.reviews.week}
        />
      </div>

      {/* Comparativa semana vs semana anterior */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm mb-8">
        <h2 className="mb-1 text-base font-semibold text-neutral-900">
          {t('compare')}
        </h2>
        <p className="mb-6 text-xs text-neutral-500">
          {t('bars')}
        </p>
        <div className="space-y-5">
          <GrowthBar label={t('newFollow')}  week={analytics.follows.week}  prevWeek={analytics.follows.prev_week} />
          <GrowthBar label={t('newLikes')}     week={analytics.likes.week}    prevWeek={analytics.likes.prev_week} />
          <GrowthBar label={t('postsLabel')}       week={analytics.posts.week}    prevWeek={0} />
          <GrowthBar label={t('newReview')}      week={analytics.reviews.week}  prevWeek={0} />
        </div>
      </section>

      {/* Crecimiento mensual de seguidores */}
      {analytics.follows.month > 0 && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-neutral-900">{t('month')}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: t('f30'), value: analytics.follows.month },
              { label: t('c7'),    value: analytics.customers.week },
              { label: t('p7'),       value: analytics.posts.week },
              { label: t('r7'),     value: analytics.reviews.week },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-xl bg-neutral-50 p-4">
                <p className="text-xs text-neutral-500">{label}</p>
                <p className="mt-1.5 text-2xl font-black text-neutral-900">{value}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {totalEngagement === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-neutral-200 py-16 text-center">
          <p className="text-4xl" aria-hidden>📊</p>
          <h2 className="mt-4 text-base font-semibold text-neutral-900">{t('emptyStats')}</h2>
          <p className="mt-2 text-sm text-neutral-500">
            {t('statsHint')}
          </p>
        </div>
      )}
    </main>
  )
}
