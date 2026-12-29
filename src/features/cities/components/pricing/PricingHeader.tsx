import Link from 'next/link'
import { Eye, MapPin } from 'lucide-react'
import { CityCover } from '../CitiesHero'

interface Props {
  city?: { name: string; slug: string }
  cover?: string
}

export function PricingHeader({ city, cover }: Props) {
  return (
    <CityCover backgroundImageUrl={cover}>
      <header className="relative flex min-h-44 flex-col items-start justify-end gap-2 px-5 py-6 text-white sm:min-h-48 sm:px-8 sm:py-7">
        {city ? (
          <Link href={{ pathname: `/cities/${city.slug}` }} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
            <MapPin aria-hidden size={16} /> {city.name}
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-100 px-3 py-1 text-xs font-semibold text-primary-900">
            <Eye aria-hidden size={15} /> Vista previa
          </span>
        )}
        <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-4xl">
          {city ? 'Planes y servicios de ' + city.name : 'Planes y servicios por ciudad'}
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-white/95">
          {city ? 'Solicita información al equipo local sin activar una suscripción.'
            : 'Los nombres de los planes son ejemplos. Puedes explorar los formularios sin enviar solicitudes.'}
        </p>
      </header>
    </CityCover>
  )
}
