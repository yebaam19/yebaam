import { notFound } from 'next/navigation'
import { CityPricingEditor } from '@/features/admin/components/cities/pricing/CityPricingEditor'
import { getCityBySlug } from '@/features/cities/server/city.server'

export default async function PricingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const city = await getCityBySlug(slug)
  if (!city) notFound()
  return <CityPricingEditor city={city} />
}
