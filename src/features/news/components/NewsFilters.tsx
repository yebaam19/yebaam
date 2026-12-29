'use client'

import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react'
import { Check, ChevronDown, Globe2 } from 'lucide-react'
import Link from 'next/link'
import { newsScopes, scopeLabels } from '../lib/scope-labels'
import type { NewsScope, NewsSection } from '../types'

interface Props {
  basePath: string
  sections: NewsSection[]
  activeSection?: string
  activeScope?: NewsScope
  availableScopes?: readonly NewsScope[]
}

function filterLink(pathname: string, section?: string, scope?: NewsScope) {
  return { pathname, query: { ...(section && { seccion: section }), ...(scope && { alcance: scope }) } }
}

interface Option {
  name: string
  href: ReturnType<typeof filterLink>
  active: boolean
}

function FilterMenu({ label, options, scope = false }: { label: string; options: Option[]; scope?: boolean }) {
  const current = options.find(option => option.active)
  const showLabel = !current || (scope && current === options[0])
  return (
    <Menu>
      <MenuButton aria-label={showLabel ? label : label + ' ' + current.name}
        className="flex min-h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-sm py-1 text-sm font-medium hover:text-primary-800 focus-visible:outline-primary-800 dark:hover:text-primary-300 dark:focus-visible:outline-primary-300">
        {scope && <Globe2 size={16} aria-hidden className="shrink-0" />}
        <span className="line-clamp-2 text-left wrap-anywhere">{showLabel ? label : current.name}</span>
        <ChevronDown size={16} aria-hidden className="shrink-0" />
      </MenuButton>
      <MenuItems anchor={scope ? 'bottom end' : 'bottom start'}
        className="z-50 max-h-[70vh] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl bg-white p-1.5 text-sm shadow-lg outline-none [--anchor-padding:16px] dark:bg-neutral-800">
        {options.map(option => (
          <MenuItem key={option.name}>
            <Link href={option.href} aria-current={option.active ? 'page' : undefined}
              className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 wrap-anywhere aria-[current=page]:text-primary-800 data-focus:bg-neutral-100 dark:aria-[current=page]:text-primary-300 dark:data-focus:bg-neutral-700">
              {option.name}
              {option.active && <Check aria-hidden size={16} className="shrink-0" />}
            </Link>
          </MenuItem>
        ))}
      </MenuItems>
    </Menu>
  )
}

export function NewsFilters({ basePath, sections, activeSection, activeScope, availableScopes = newsScopes }: Props) {
  const topics = [{ slug: '', name: 'Portada' }, ...sections].map(({ slug, name }) => ({
    name, href: filterLink(basePath, slug, activeScope), active: slug === (activeSection ?? ''),
  }))
  const scopes = [
    { name: 'Todos los alcances', href: filterLink(basePath, activeSection), active: !activeScope },
    ...availableScopes.map(scope => ({
      name: scopeLabels[scope], href: filterLink(basePath, activeSection, scope), active: scope === activeScope,
    })),
  ]

  return (
    <nav aria-label="Filtros de noticias" className="flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800">
      <div className="flex min-w-0 text-primary-800 @4xl:hidden dark:text-primary-300">
        <FilterMenu label="Sección" options={topics} />
      </div>
      <div className="hidden min-w-0 gap-5 overflow-x-auto text-sm text-neutral-600 @4xl:flex dark:text-neutral-300">
        {topics.map(topic => (
          <Link key={topic.name} href={topic.href} aria-current={topic.active ? 'page' : undefined}
            className="border-b-2 border-transparent py-3.5 font-medium whitespace-nowrap hover:text-primary-800 focus-visible:-outline-offset-2 aria-[current=page]:border-primary-700 aria-[current=page]:font-semibold aria-[current=page]:text-primary-800 dark:hover:text-primary-300 dark:aria-[current=page]:text-primary-300">
            {topic.name}
          </Link>
        ))}
      </div>
      <div className="flex max-w-[60%] shrink-0">
        <FilterMenu label="Alcance" options={scopes} scope />
      </div>
    </nav>
  )
}
