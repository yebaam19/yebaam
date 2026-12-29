import Link from 'next/link'
import { ArrowUpRight, Megaphone, PenLine, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import { newsCoverUrl } from '../server/news.server'
import type { NewsAd, NewsArticle, NewsModuleSettings, NewsScope, NewsSection } from '../types'
import { NewsCard } from './NewsCard'
import { NewsFilters } from './NewsFilters'
import { WeatherWidget } from './WeatherWidget'

interface Props {
  articles: NewsArticle[]
  sections: NewsSection[]
  settings: NewsModuleSettings
  ads?: NewsAd[]
  recommended?: NewsArticle[]
  activeSection?: string
  activeScope?: NewsScope
  availableScopes?: readonly NewsScope[]
  basePath?: string
  cityName?: string
  manageHref?: string
}

const utilityLink = 'inline-flex min-h-11 min-w-10 items-center justify-center gap-2 rounded-lg text-sm font-medium hover:text-primary-800 focus-visible:outline-primary-800 dark:hover:text-primary-300 dark:focus-visible:outline-primary-300'

function NewsHeader({ basePath, cityName, manageHref, weather }: {
  basePath: string; cityName?: string; manageHref?: string; weather: boolean
}) {
  return (
    <header className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
      <h1 className="text-2xl font-bold tracking-tight text-balance wrap-anywhere @xl:text-3xl">
        <Link href={{ pathname: basePath }}>{cityName ? 'Noticias de ' + cityName : 'Noticias'}</Link>
      </h1>
      <div className="flex items-center text-neutral-700 @xl:gap-5 dark:text-neutral-200">
        {weather && <WeatherWidget cityName={cityName} />}
        <Link href="/promociones" className={utilityLink}>
          <Megaphone size={18} aria-hidden /><span className="sr-only @xl:not-sr-only">Promociones</span>
        </Link>
        {manageHref && (
          <Link href={{ pathname: manageHref }} className={utilityLink}>
            <Settings size={18} aria-hidden /><span className="sr-only @xl:not-sr-only">Administrar fuentes</span>
          </Link>
        )}
        <Link href="/noticias/crear" className="ml-1 inline-flex min-h-10 items-center gap-2 rounded-full bg-primary-800 px-4 text-sm font-semibold text-white hover:bg-primary-900 focus-visible:outline-offset-2 dark:bg-primary-300 dark:text-primary-900 dark:hover:bg-primary-200">
          <PenLine size={16} aria-hidden className="hidden @sm:block" /> Publicar
        </Link>
      </div>
    </header>
  )
}

function NewsAds({ ads }: { ads: NewsAd[] }) {
  return (
    <aside aria-label="Publicidad" className="mt-8 flex flex-wrap gap-6 border-t pt-6">
      {ads.map(ad => {
        const image = newsCoverUrl(ad.imageCfImageId)
        return (
          <a key={ad.id} href={ad.destinationUrl} target="_blank" rel="noreferrer"
            className="flex max-w-md min-w-0 flex-1 basis-64 items-center gap-3 rounded-lg wrap-anywhere hover:underline">
            {image && <img src={image} alt="" className="w-1/3 rounded-lg" loading="lazy" />}
            <div>
              <p className="text-xs text-neutral-600 dark:text-neutral-300">#Publicidad · {ad.advertiserName}</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                {ad.headline}<ArrowUpRight size={16} className="shrink-0" aria-hidden />
              </p>
            </div>
          </a>
        )
      })}
    </aside>
  )
}

export function NewsPortal({
  articles, sections, settings, ads = [], recommended = [], activeSection, activeScope,
  availableScopes, basePath = '/noticias', cityName, manageHref,
}: Props) {
  const featured = articles.find(article => article.isFeatured) ?? articles[0]
  const rest = articles.filter(article => article.id !== featured?.id)
  const hasFilters = Boolean(activeSection || activeScope)
  const visibleIds = new Set(articles.map(article => article.id))
  const suggestions = recommended.filter(article => !visibleIds.has(article.id))
  const commented = settings.trendsEnabled && rest.length > 3
    ? rest.filter(article => article.commentCount > 0).sort((a, b) => b.commentCount - a.commentCount).slice(0, 3)
    : []
  const remaining = rest.filter(article => !commented.includes(article))

  return (
    <div className="@container text-neutral-900 selection:bg-primary-200 selection:text-primary-900 dark:text-neutral-50">
      <NewsHeader basePath={basePath} cityName={cityName} manageHref={manageHref} weather={settings.weatherEnabled} />
      <NewsFilters basePath={basePath} sections={sections} activeSection={activeSection}
        activeScope={activeScope} availableScopes={availableScopes} />
      {featured ? (
        <section aria-label="Noticia principal" className="mt-5 @3xl:mt-8">
          <NewsCard article={featured} priority />
        </section>
      ) : (
        <section className="py-12">
          <h2 className="text-xl font-semibold">
            {hasFilters ? 'No hay noticias con estos filtros' : 'Aún no hay noticias publicadas'}
          </h2>
          {hasFilters && (
            <Link href={{ pathname: basePath }} className="mt-2 inline-block py-2 font-medium text-primary-800 hover:underline dark:text-primary-300">
              Limpiar filtros
            </Link>
          )}
        </section>
      )}
      {settings.adsEnabled && ads.length > 0 && <NewsAds ads={ads} />}
      {remaining.length > 0 && (
        <div className={cn('mt-8 grid gap-8 border-t border-neutral-200 pt-6 dark:border-neutral-800',
          commented.length > 0 && '@4xl:grid-cols-[2fr_1fr]')}>
          <section aria-label="Más noticias" className="min-w-0">
            <h2 className="mb-5 text-xl font-semibold">Más noticias</h2>
            <div className={cn('grid gap-6 @xl:grid-cols-2', !commented.length && '@4xl:grid-cols-3')}>
              {remaining.map(article => <NewsCard key={article.id} article={article} />)}
            </div>
          </section>
          {commented.length > 0 && (
            <aside aria-label="Más comentadas" className="min-w-0">
              <h2 className="text-xl font-semibold">Más comentadas</h2>
              <ol className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {commented.map(article => (
                  <li key={article.id}>
                    <Link href={`/noticias/${article.slug}`} className="block py-4 font-medium wrap-anywhere hover:underline">
                      {article.isSponsored && <span className="text-secondary-900 dark:text-secondary-200">#Publicidad · </span>}
                      {article.title}
                      <span className="mt-1 block text-xs font-normal text-neutral-600 dark:text-neutral-300">
                        {article.commentCount} {article.commentCount === 1 ? 'comentario' : 'comentarios'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </aside>
          )}
        </div>
      )}
      {suggestions.length > 0 && (
        <section className="mt-8 border-t border-neutral-200 pt-6 dark:border-neutral-800">
          <h2 className="mb-5 text-xl font-semibold">Recomendado para ti</h2>
          <div className="grid gap-6 @xl:grid-cols-2 @4xl:grid-cols-3">
            {suggestions.map(article => <NewsCard key={article.id} article={article} />)}
          </div>
        </section>
      )}
    </div>
  )
}
