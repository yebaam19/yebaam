import type { Metadata } from 'next'
import { template } from '@/features/admin/components/cities/pricing/catalog'
import { getFeaturedHeroCity } from '@/features/cities/server/cities.server'
import { PricingHeader } from '@/features/cities/components/pricing/PricingHeader'
import { PublicPricing } from '@/features/cities/components/pricing/PublicPricing'

const title = 'Planes y servicios por ciudad · Vista previa'
const description = 'Vista previa de los planes, servicios y convenios institucionales de los portales de ciudad.'

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  openGraph: { title, description, url: '/cities/planes/demo', siteName: 'YEBAAM' },
  twitter: { card: 'summary', title, description },
}

export default async function PricingDemoPage() {
  const city = await getFeaturedHeroCity()
  return (
    <section className="mx-auto max-w-6xl space-y-6 py-6 sm:px-6">
      <PricingHeader cover={city?.coverImageUrl} />
      <PublicPricing demo catalog={template} />
    </section>
  )
}
