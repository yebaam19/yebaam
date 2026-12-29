import type { Metadata } from 'next'
import { template } from '@/features/admin/components/cities/pricing/catalog'
import { PublicPricing } from '@/features/cities/components/pricing/PublicPricing'

const title = 'Planes y servicios por ciudad · Vista previa'
const description = 'Compara los planes mensuales y anuales y explora los formularios de servicios y convenios institucionales.'

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: false },
  openGraph: { title, description, url: '/cities/planes/demo', siteName: 'YEBAAM' },
  twitter: { card: 'summary', title, description },
}

export default function PricingDemoPage() {
  return (
    <section className="mx-auto max-w-6xl space-y-8 py-8 sm:px-6">
      <header className="space-y-3">
        <p className="font-medium text-primary-900 dark:text-primary-300">Vista previa · Precios de ejemplo</p>
        <h1 className="text-3xl font-semibold">Planes y servicios por ciudad</h1>
        <p className="max-w-3xl">
          Compara los precios mensuales y anuales. Elige un plan o servicio para ver su formulario.
          En esta demostración no se envían solicitudes ni se realizan cobros.
        </p>
      </header>
      <PublicPricing demo catalog={template} />
    </section>
  )
}
