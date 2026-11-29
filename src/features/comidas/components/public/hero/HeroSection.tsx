'use client'

import { useFormatter, useTranslations } from 'next-intl'
import Link from 'next/link'
import { Search } from 'lucide-react'

interface Props {
  filters: { q: string; city: string; category: string; maxUsd: number | null; openNow: boolean }
  categories: string[]
  count: number | null
}

const field = 'mt-1 block w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5'
export function HeroSection({ count, filters, categories }: Props) {
  const { q: query, city, category, maxUsd, openNow } = filters
  const t = useTranslations('businesses.directorySearch')
  const format = useFormatter()
  return (
    <section aria-labelledby="hero-heading" className="bg-primary-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 id="hero-heading" className="text-4xl font-bold text-neutral-950 sm:text-5xl">{t('title')}</h1>
        <p className="mt-3 text-neutral-700">{t('intro')}</p>
        <form key={JSON.stringify(filters)} action="/negocios" method="get" role="search"
          className="mt-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
          <label>{t('name')}<input className={field} type="search" name="q" defaultValue={query} /></label>
          <label>{t('category')}
            <select className={field} name="category" defaultValue={category}>
              <option value="">{t('all')}</option>
              {categories.map((id) => <option key={id} value={id}>{t.has(`categories.${id}`) ? t(`categories.${id}`) : id}</option>)}
            </select>
          </label>
          <label>{t('city')}<input className={field} name="city" defaultValue={city} /></label>
          <label>{t('price')}<input type="number" name="maxUsd" className={field} min="0" step="0.01" defaultValue={maxUsd ?? ''} /></label>
          <label className="flex items-center gap-2 py-3"><input type="checkbox" name="openNow" value="1" defaultChecked={openNow} />{t('open')}</label>
          <button className="flex items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 py-3 font-semibold text-white">
            <Search size={16} aria-hidden="true" />{t('search')}
          </button>
        </form>
        {(query || category || city || maxUsd !== null || openNow) && <Link href="/negocios" className="mt-3 inline-block underline">{t('reset')}</Link>}
        {count !== null && (
          <dl aria-label={t('countLabel')} className="mt-5 flex items-baseline gap-2 text-sm">
            <dt>{query ? t('matches', { count, query }) : t('count', { count })}</dt>
            <dd className="text-lg font-bold">{format.number(count)}</dd>
          </dl>
        )}
      </div>
    </section>
  )
}
