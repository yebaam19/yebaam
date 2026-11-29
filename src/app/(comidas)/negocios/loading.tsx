import { useTranslations } from 'next-intl'

export default function Loading() {
  const t = useTranslations('businesses.foodDetail')
  return (
    <main className="container mx-auto px-4 py-8">
      <span role="status" className="sr-only">{t('loading')}</span>
      <div className="h-9 w-64 bg-muted animate-pulse rounded mb-6" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="rounded-xl bg-muted animate-pulse h-64" />
        ))}
      </div>
    </main>
  )
}
