import { useTranslations } from 'next-intl'

export default function Loading() {
  const t = useTranslations('businesses.foodDetail')
  return (
    <main className="container mx-auto px-4 py-8">
      <span role="status" className="sr-only">{t('loading')}</span>
      <div className="h-8 w-32 bg-muted animate-pulse rounded mb-6" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="aspect-square bg-muted animate-pulse rounded-xl" />
        ))}
      </div>
    </main>
  )
}
