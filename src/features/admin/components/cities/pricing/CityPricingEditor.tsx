import { notFound } from 'next/navigation'
import { readPricing } from '@/features/admin/server/city-pricing'
import { CityPricingTab } from './CityPricingTab'

export async function CityPricingEditor({ city }: { city: { id: string; name: string } }) {
  const draft = await readPricing(city.id)
  if (!draft) notFound()
  return <CityPricingTab key={city.id} cityId={city.id} cityName={city.name} initial={draft} />
}
