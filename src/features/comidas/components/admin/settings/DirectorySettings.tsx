'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { saveDirectoryDetails } from '../../../actions/directory-details.actions'
import { weekDays, type DirectoryDetails } from '../../../lib/directory-details'

const field = 'mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2'
export function DirectorySettings({ business, zones }: { business: DirectoryDetails & { id: string }; zones: string[] }) {
  const t = useTranslations('businesses.directorySettings')
  const locale = useLocale()
  const [weekly, setWeekly] = useState(!!business.weekly_hours)
  const [days, setDays] = useState(Object.keys(business.weekly_hours ?? {}))
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null)
  const [pending, setPending] = useState(false)
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setStatus(null)
    try {
      setStatus(await saveDirectoryDetails(business.id, data) ? 'saved' : 'failed')
    } catch {
      setStatus('failed')
    } finally {
      setPending(false)
    }
  }
  return <form onSubmit={save} className="my-8 space-y-4 rounded-2xl border p-5">
    <h2 className="text-lg font-bold">{t('heading')}</h2>
    <label className="block">{t('area')}<input name="area" className={field} defaultValue={business.area ?? ''} maxLength={120} /></label>
    <label className="flex gap-2"><input type="checkbox" name="schedule" checked={weekly} onChange={e => setWeekly(e.target.checked)} />{t('schedule')}</label>
    <fieldset disabled={!weekly} hidden={!weekly} className="space-y-3">
      <label>{t('timeZone')}<select className={field} name="zone" required defaultValue={business.time_zone ?? ''}>
        <option value="">{t('chooseZone')}</option>{zones.map(zone => <option key={zone}>{zone}</option>)}
      </select></label>
      {weekDays(locale).map(({ id, label }) => <div key={id} className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-28 gap-2"><input type="checkbox" name={'day-' + id} checked={days.includes(id)}
          onChange={e => setDays(e.target.checked ? [...days, id] : days.filter(day => day !== id))} />{label}</label>
        {(['open', 'close'] as const).map(key => <label key={key} className="text-sm">{t(key)}
          <input className={field} type="time" name={key + '-' + id} required disabled={!days.includes(id)}
            defaultValue={business.weekly_hours?.[id]?.[key] ?? ''} /></label>)}
      </div>)}
      <p className="text-sm">{t('overnight')}</p>
    </fieldset>
    <label className="block">{t('kind')}<select className={field} name="kind" defaultValue={business.action_kind ?? 'contact'}>
      {(['contact','order','reserve'] as const).map(kind => <option key={kind} value={kind}>{t(kind)}</option>)}
    </select></label>
    <label className="block">{t('url')}<input className={field} name="url" type="url" pattern="https://.+" maxLength={2048} defaultValue={business.action_url ?? ''} /></label>
    <p className="text-sm">{t('urlHint')}</p>
    <button disabled={pending} className="rounded-lg bg-primary-700 px-4 py-2 text-white">{t('save')}</button>
    <p role="status">{status && t(status)}</p>
  </form>
}
