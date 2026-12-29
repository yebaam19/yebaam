import type { Metadata } from 'next'
import {
  NewsPortal, getActiveNewsAds, getNewsFeed, getNewsSections, getNewsSettings, getRecommendedNews,
} from '@/features/news'
import { newsScopes } from '@/features/news/lib/scope-labels'

export const metadata: Metadata = {
  title: 'Noticias',
  description: 'Noticias locales, regionales, nacionales e internacionales.',
}

export default async function NoticiasPage({ searchParams }: {
  searchParams: Promise<{ seccion?: string; alcance?: string }>
}) {
  const { seccion, alcance } = await searchParams
  const scope = newsScopes.find(value => value === alcance)
  const [settings, sections, articles, ads, recommended] = await Promise.all([
    getNewsSettings(),
    getNewsSections(),
    getNewsFeed({ section: seccion, scope }),
    getActiveNewsAds(),
    seccion || scope ? [] : getRecommendedNews(),
  ])
  if (!settings.newsEnabled) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Noticias temporalmente fuera de servicio</h1>
      </section>
    )
  }
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <NewsPortal settings={settings} sections={sections} articles={articles} ads={ads}
        recommended={recommended} activeSection={seccion} activeScope={scope} />
    </div>
  )
}
