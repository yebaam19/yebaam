import { getTranslations, getFormatter } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { requireSession } from '@/lib/auth'
import { getBusinessById, getActivityLogs } from '@/features/comidas/server/business.server'
import { PageHeader } from '@/features/comidas/components/admin/shared/PageHeader'

interface Props {
  params: Promise<{ businessId: string }>
}

export default async function AdminActividadPage({ params }: Props) {
  await requireSession()
  const t = await getTranslations('businesses.directoryManagement')
  const format = await getFormatter()
  const { businessId } = await params

  const [business, logs] = await Promise.all([
    getBusinessById(businessId),
    getActivityLogs(businessId),
  ])
  if (!business) notFound()

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader
        title={t('activity')}
        subtitle={business.name}
      />

      {logs.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-neutral-200 py-16 text-center">
          <p className="text-4xl" aria-hidden="true">📋</p>
          <h2 className="mt-4 text-base font-semibold text-neutral-900">{t('activityEmpty')}</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {t('activityHint')}
          </p>
        </div>
      ) : (
        <ol className="relative border-l border-neutral-200" aria-label={t('history')}>
          {logs.map((log) => (
            <li key={log.id} className="mb-6 ml-6">
              <span
                className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary-100 ring-4 ring-white"
                aria-hidden="true"
              />
              <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 shadow-sm">
                <p className="text-sm font-medium text-neutral-900">
                  {t.has(log.action) ? t(log.action) : log.action}
                </p>
                {log.details && (
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {typeof log.details === 'object' ? JSON.stringify(log.details) : String(log.details)}
                  </p>
                )}
                <time
                  dateTime={log.created_at}
                  className="mt-1 block text-xs text-neutral-400"
                >
                  {format.dateTime(new Date(log.created_at), { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  )
}
