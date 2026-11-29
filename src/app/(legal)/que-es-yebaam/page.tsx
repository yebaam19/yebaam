import type { Metadata } from 'next'
import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'

const path = '/que-es-yebaam'
const destinations = [
  ['cities', '/cities'],
  ['communities', '/comunidades'],
  ['businesses', '/negocios'],
  ['services', '/professional-services'],
  ['forum', '/foro'],
] as const

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('landing.about')
  const locale = await getLocale()
  const title = locale === 'en' ? 'YEBAAM | Social media for local communities' : 'YEBAAM | Red social para personas y comunidades'
  const description = t('summary')
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: 'YEBAAM', title, description, url: path, locale: locale === 'en' ? 'en_US' : 'es_CO' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function AboutYebaam() {
  const t = await getTranslations('landing.about')
  return (
    <article className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold sm:text-4xl">{t('title')}</h1>
        <p className="mt-4 text-lg leading-relaxed">{t('summary')}</p>
      </header>
      <section>
        <h2 className="text-xl font-semibold">{t('participate')}</h2>
        <p className="mt-2 leading-relaxed">{t('features')}</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">{t('discover')}</h2>
        <p className="mt-2 leading-relaxed">{t('publicAccess')}</p>
        <ul className="mt-3 space-y-2">
          {destinations.map(([label, href]) => (
            <li key={href}><Link className="font-medium underline underline-offset-4" href={href}>{t(label)}</Link></li>
          ))}
        </ul>
      </section>
    </article>
  )
}
