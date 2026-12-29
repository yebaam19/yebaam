import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCachedAuthUser } from '@/features/auth/actions/auth.actions'
import { PricingHeader } from '@/features/cities/components/pricing/PricingHeader'
import { PublicPricing } from '@/features/cities/components/pricing/PublicPricing'
import { getCityBySlug } from '@/features/cities/server/city.server'
import { publicPricing } from '@/features/cities/server/pricing.server'

export default async function PlansPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const city = await getCityBySlug(slug)
  if (!city) notFound()
  const [publication, user] = await Promise.all([publicPricing(city.id), getCachedAuthUser()])
  if (!publication) notFound()
  const registered = Boolean(user && !user.isAnonymous)
  return (
    <section className="space-y-6">
      <PricingHeader city={city} cover={city.coverImageUrl} />
      {registered && (
        <Link href={{ pathname: `/cities/${city.slug}/planes/solicitudes` }}
          className="inline-block text-sm font-medium text-primary-800 hover:underline dark:text-primary-300">
          Mis solicitudes
        </Link>
      )}
      <PublicPricing key={city.id + ':' + publication.revision} {...publication} cityId={city.id} slug={city.slug} registered={registered} />
    </section>
  )
}
