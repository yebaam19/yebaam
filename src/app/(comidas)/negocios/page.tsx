import { getTranslations } from 'next-intl/server'
import LanguageSwitch from '@/components/settings/LanguageSwitch'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Store } from 'lucide-react'
import { readDirectoryFilters, searchDirectory, type DirectoryQuery } from '@/features/comidas/server/directory-search'
import { getFollowedBusinesses } from '@/features/comidas/server/engagement.server'
import { getAuthUser } from '@/features/auth/actions/auth.actions'
import { NegociosList } from '@/features/comidas/components/public/NegociosList'
import { HeroSection } from '@/features/comidas/components/public/HeroSection'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('businesses.directorySearch')
  return { title: t('title') + ' | Yebaam', description: t('intro') }
}

interface PageProps {
  searchParams: Promise<DirectoryQuery>
}

export default async function NegociosPage({ searchParams }: PageProps) {
  const params = await searchParams
  const filters = readDirectoryFilters(params)
  const t = await getTranslations('businesses.directorySearch')

  const [{ businesses, categories, count }, user] = await Promise.all([
    searchDirectory(filters),
    getAuthUser().catch(() => null),
  ])

  const followedBusinesses = user ? await getFollowedBusinesses().catch(() => null) : []
  const followedIds = followedBusinesses ? new Set(followedBusinesses.map((b) => b.id)) : undefined

  const pageUrl = (page: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string' && value) query.set(key, value)
    }
    query.set('page', String(page))
    return { pathname: '/negocios', query: Object.fromEntries(query) }
  }
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / 24))
  return (
    <>
      {/* ── Sticky header — regreso a la plataforma Yebaam ────── */}
      <header className="sticky top-0 z-50 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/feed"
              className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50 hover:border-neutral-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{t('back')}</span>
              <span className="sm:hidden">Yebaam</span>
            </Link>

            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-700">
                <Store size={15} className="text-white" aria-hidden="true" />
              </div>
              <span className="text-sm font-bold text-neutral-900">{t('directory')}</span>
            </div>
          </div>

          <LanguageSwitch />
          {user && (
            <Link
              href="/negocios/crear"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              + {t('register')}
            </Link>
          )}
        </div>
      </header>

      {/* ── Hero (sin búsqueda duplicada) ─────────────────────── */}
      <HeroSection filters={filters} categories={categories} count={count} />

      {/* ── Listado — filtro iniciado desde ?q= del Hero ─────── */}
      {user && !followedIds && <p role="status">{t('followError')}</p>}
      <NegociosList
        businesses={businesses}
        initialQuery={filters.q}
        isAuthenticated={!!user && !!followedIds}
        followedIds={followedIds}
      />
      {(totalPages > 1 || filters.page > 1) && <nav aria-label={t('pagination')} className="mx-auto flex max-w-7xl items-center gap-4 px-4 pb-8">
        {filters.page > 1 && <Link href={pageUrl(Math.min(filters.page - 1, totalPages))}>{t('previous')}</Link>}
        <span>{t('page', { page: filters.page, total: totalPages })}</span>
        {filters.page < totalPages && <Link href={pageUrl(filters.page + 1)}>{t('next')}</Link>}
      </nav>}
    </>
  )
}
