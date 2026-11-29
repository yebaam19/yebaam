import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'
import { listActivePromotions } from '@/features/comidas/server/promotion.server'
import { PromotionCard } from '@/features/comidas/components/public/PromotionCard'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('businesses.foodDetail')
  return { title: t('promociones'), description: t('promoMeta') }
}

export default async function PromocionesPage() {
  const t = await getTranslations('businesses.foodDetail')
  const promotions = await listActivePromotions()

  return (
    <main className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">{t('promociones')}</h1>
      {promotions.length === 0 ? (
        <p className="text-muted-foreground">{t('noOffers')}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {promotions.map((p) => (
            <PromotionCard key={p.id} promotion={p} />
          ))}
        </div>
      )}
    </main>
  )
}
