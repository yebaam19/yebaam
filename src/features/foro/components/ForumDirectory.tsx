'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import type { ForoSpace } from '../types'

type Entry = Pick<ForoSpace, 'slug' | 'name' | 'description' | 'ownerType'>

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export default function ForumDirectory({ entries }: { entries: Entry[] }) {
  const t = useTranslations('foro.discovery')
  const [query, setQuery] = useState('')
  const term = normalize(query.trim())
  const matches = entries.filter(({ name, description }) =>
    normalize(`${name} ${description ?? ''}`).includes(term),
  )
  const cities = matches.filter((entry) => entry.ownerType === 'city')
  const others = matches.filter((entry) => entry.ownerType !== 'city')

  if (!entries.length) return <p>{t('emptyDiscovery')}</p>

  return (
    <>
      <label className="flex items-center gap-3 rounded-full bg-white px-4 ring-1 ring-neutral-200 focus-within:ring-2 focus-within:ring-primary-700 dark:bg-neutral-900 dark:ring-neutral-700">
        <Search aria-hidden size={19} className="shrink-0 text-neutral-500" />
        <input
          type="search"
          aria-label={t('search')}
          placeholder={t('search')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent py-3 pl-0 text-base focus:ring-0 sm:text-sm"
        />
      </label>
      {!matches.length && <p role="status">{t('noResults')}</p>}
      {[{ city: true, group: cities }, { city: false, group: others }].map(({ city, group }) => {
        if (!group.length) return null
        return (
          <section key={city ? 'cities' : 'other'}>
            <h2 className="mb-3 text-lg font-semibold">{city ? t('cities') : t('spaces')}</h2>
            <ul className="grid overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200 sm:grid-cols-2 dark:bg-neutral-900 dark:ring-neutral-800">
              {group.map(({ slug, name, description, ownerType }) => (
                <li key={slug} className="border-b border-neutral-100 sm:odd:border-r dark:border-neutral-800">
                  <Link
                    href={{ pathname: `/foro/${slug}` }}
                    className="flex h-full items-center justify-between gap-4 px-5 py-4 hover:bg-primary-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700 dark:hover:bg-neutral-800"
                  >
                    <div className="min-w-0 wrap-anywhere">
                      {!city && <p className="text-xs font-medium text-primary-800 dark:text-primary-300">{t(`owners.${ownerType}`)}</p>}
                      <h3 className="font-medium">{name}</h3>
                      {description && (
                        <p className="mt-1 line-clamp-2 text-sm text-neutral-600 dark:text-neutral-400">{description}</p>
                      )}
                    </div>
                    <ChevronRight aria-hidden size={17} className="shrink-0 text-neutral-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
