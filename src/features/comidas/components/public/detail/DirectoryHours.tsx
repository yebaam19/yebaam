import { useLocale, useTranslations } from 'next-intl'
import { weekDays, type DirectoryDetails } from '../../../lib/directory-details'

export function DirectoryHours({ business }: { business: DirectoryDetails & { city: string | null } }) {
  const t = useTranslations('businesses.directorySettings')
  const locale = useLocale()
  const formatter = new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' })
  const time = (clock: string) => formatter.format(new Date('2000-01-01T' + clock + ':00Z'))
  return <section className="mx-auto max-w-6xl px-5 py-4">
    {business.area && <p>{[business.area, business.city].filter(Boolean).join(', ')}</p>}
    {business.weekly_hours && business.time_zone ? <details>
      <summary className="cursor-pointer font-semibold">{t('hours')} · {business.time_zone}</summary>
      <dl className="mt-2 max-w-sm space-y-1">
        {weekDays(locale).map(({ id, label }) => {
          const shift = business.weekly_hours?.[id]
          const hours = shift ? time(shift.open) + ' – ' + time(shift.close) + (shift.close <= shift.open ? ' (+1)' : '') : t('closed')
          return <div key={id} className="flex justify-between gap-4"><dt>{label}</dt><dd>{hours}</dd></div>
        })}
      </dl>
    </details> : <p className="text-sm text-neutral-600">{t('unknown')}</p>}
  </section>
}
