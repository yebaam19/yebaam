import Link from 'next/link'
import { notFound } from 'next/navigation'
import { offerLabels } from '@/features/admin/components/cities/pricing/catalog'
import { pricingRequests } from '../../server/pricing.server'
import { getCityBySlug } from '../../server/city.server'
import { RequestActions } from './RequestActions'

export interface RequestPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ cursor?: string }>
}

const states = { new: 'Recibida', read: 'Leída', resolved: 'Resuelta' }

export async function RequestList({ params, searchParams, inbox }: RequestPageProps & { inbox: boolean }) {
  const [{ slug }, { cursor }] = await Promise.all([params, searchParams])
  const city = await getCityBySlug(slug)
  if (!city) notFound()
  const result = await pricingRequests(city.id, inbox, typeof cursor === 'string' ? cursor : undefined)
  if (!result) notFound()
  const portal = '/cities/' + city.slug
  const pathname = portal + (inbox ? '/tarifas' : '/planes') + '/solicitudes'

  return (
    <section className="space-y-5">
      <Link href={{ pathname: portal }} className="underline">{city.name}</Link>
      <h1 className="text-2xl font-semibold">{inbox ? 'Solicitudes y convenios' : 'Mis solicitudes'}</h1>
      {!result.rows.length && <p>No hay solicitudes para mostrar.</p>}
      {result.rows.map(row => (
        <article key={row.id} className="space-y-2 border-t border-neutral-300 py-4 text-sm [overflow-wrap:anywhere]">
          <p>{new Date(row.created_at).toLocaleDateString('es-CO')} · {states[row.status]}</p>
          <h2 className="text-lg font-semibold">{offerLabels[row.kind]} · {row.name}{row.price && ' · ' + row.price}</h2>
          {row.institution && <p>{row.institution} · {row.certificates} certificados</p>}
          <p className="whitespace-pre-wrap">{row.message}</p>
          <p>{row.email}</p>
          {inbox && row.status !== 'resolved' && <RequestActions cityId={city.id} id={row.id} unread={row.status === 'new'} />}
        </article>
      ))}
      <nav className="flex gap-4 underline">
        {cursor && <Link href={{ pathname }}>Más recientes</Link>}
        {result.next && <Link href={{ pathname, query: { cursor: result.next } }}>Ver anteriores</Link>}
      </nav>
    </section>
  )
}
