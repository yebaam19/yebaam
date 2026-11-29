import { getFormatter, getTranslations } from 'next-intl/server'
import { fetchBusinessStats } from '@/features/comidas/server/stats.server'

export async function DashboardStats({ businessId }: { businessId: string }) {
  const [stats, t, format] = await Promise.all([
    fetchBusinessStats(businessId), getTranslations('businesses.directoryAdmin'), getFormatter(),
  ])
  const metrics = [
    ['followers', stats.follows], ['Publicaciones', stats.posts], ['reactions', stats.reactions],
    ['comments', stats.comments], ['reviews', stats.reviews], ['likes', stats.likes],
  ] as const
  return <section className="space-y-4">
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {metrics.map(([key, value]) => <div className="rounded-2xl border bg-white p-5" key={key}>
        <dt>{t(key)}</dt><dd className="mt-2 text-3xl font-bold">{format.number(value)}</dd>
      </div>)}
    </dl>
    <p>{t('lastPost')} · {stats.lastPostAt ? format.dateTime(new Date(stats.lastPostAt), { dateStyle: 'medium' }) : t('noPost')}</p>
  </section>
}
