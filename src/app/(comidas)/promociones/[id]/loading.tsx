import { useTranslations } from 'next-intl'

export default function Loading() {
  const t = useTranslations('businesses.foodDetail')
  return (
    <main className="container mx-auto px-4 py-8 max-w-2xl">
      <span role="status" className="sr-only">{t('loading')}</span>
      <div className="h-4 w-32 bg-muted animate-pulse rounded mb-4" />
      <div className="h-56 bg-muted animate-pulse rounded-xl" />
    </main>
  )
}
