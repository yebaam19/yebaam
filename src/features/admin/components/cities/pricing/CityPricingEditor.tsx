import Link from 'next/link'
import { publishedRevision } from '@/features/cities/server/pricing.server'
import { notFound } from 'next/navigation'
import { readPricing } from '@/features/admin/server/city-pricing'
import { CityPricingTab } from './CityPricingTab'

export async function CityPricingEditor({ city }: { city: { id: string; name: string; slug: string } }) {
  const draft = await readPricing(city.id)
  if (!draft) notFound()
  const revision = await publishedRevision(city.id)
  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-4 text-sm underline">
        <Link href={{ pathname: `/cities/${city.slug}/tarifas/solicitudes` }}>Ver solicitudes y convenios</Link>
        {revision > 0 && <Link href={{ pathname: `/cities/${city.slug}/planes` }}>Ver tarifas públicas</Link>}
      </nav>
      <CityPricingTab key={city.id} cityId={city.id} cityName={city.name} initial={draft} publishedRevision={revision} />
    </div>
  )
}
