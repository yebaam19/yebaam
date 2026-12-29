import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCachedAuthUser } from '@/features/auth/actions/auth.actions'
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
      <header className="space-y-2">
        <Link href={{ pathname: `/cities/${city.slug}` }} className="text-sm underline">{city.name}</Link>
        <h1 className="text-3xl font-semibold">Planes y servicios de {city.name}</h1>
        <p>Solicita información al equipo local. Enviar una solicitud no genera cobros ni activa una suscripción.</p>
        {registered && <Link href={{ pathname: `/cities/${city.slug}/planes/solicitudes` }} className="underline">Mis solicitudes</Link>}
      </header>
      <PublicPricing key={city.id + ':' + publication.revision} {...publication} cityId={city.id} slug={city.slug} registered={registered} />
    </section>
  )
}
