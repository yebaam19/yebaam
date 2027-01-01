import { ArrowRight, Award, Check, GraduationCap, Megaphone, Store } from 'lucide-react'
import { PlanComparison } from './PlanComparison'
import type { Catalog, Offer, Service } from './catalog'

const icons = new Map([
  ['education', GraduationCap], ['award', Award], ['business', Store], ['ads', Megaphone],
])

type Request = (offer: Offer) => void

function ServiceAction({ service, onRequest, institutional = false }: {
  service: Service
  onRequest?: Request
  institutional?: boolean
}) {
  return (
    <button type="button" disabled={!onRequest}
      className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg text-left font-semibold text-primary-800 hover:underline focus-visible:outline-primary-800 disabled:cursor-default disabled:opacity-60 dark:text-primary-300"
      onClick={() => onRequest?.({ kind: institutional ? 'institution' : 'service', id: service.id, name: service.name,
        url: institutional ? service.institutionUrl : service.url })}>
      {institutional ? service.institution : service.action}
      <ArrowRight aria-hidden size={16} className="shrink-0" />
    </button>
  )
}

export function CatalogPreview({ plans, benefits, services, title, onRequest }: Catalog & { onRequest?: Request }) {
  const visible = services.filter(service => service.visible)

  return (
    <div className="@container space-y-7 text-sm [overflow-wrap:anywhere]">
      <PlanComparison plans={plans} benefits={benefits} onRequest={onRequest} />
      {visible.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="mb-4 mt-1 text-neutral-600 dark:text-neutral-300">
            Puedes solicitar estos servicios sin suscribirte a un plan.
          </p>
          <div className="grid gap-4 @2xl:grid-cols-2">
            {visible.map(service => {
              const Icon = icons.get(service.icon) ?? Store
              return (
                <article key={service.id} className="flex min-w-0 flex-col rounded-2xl border bg-white p-5 pb-3 dark:bg-neutral-900">
                  <header className="mb-3 flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200">
                      <Icon aria-hidden size={23} />
                    </span>
                    <div>
                      <h3 className="text-base font-semibold">{service.name}</h3>
                      {service.audience && <p className="text-xs text-neutral-600 dark:text-neutral-300">{service.audience}</p>}
                    </div>
                  </header>
                  {service.description && <p className="mb-3 text-neutral-600 dark:text-neutral-300">{service.description}</p>}
                  <ul className="mb-4 space-y-1.5">
                    {service.items.split('\n').filter(item => item.trim()).map((item, i) => (
                      <li key={i} className="flex gap-2">
                        <Check aria-hidden size={17} className="shrink-0 text-primary-800 dark:text-primary-300" />{item}
                      </li>
                    ))}
                  </ul>
                  {service.price && <p className="mb-3 font-semibold">{service.price}</p>}
                  <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-3 border-t pt-1.5">
                    <ServiceAction service={service} onRequest={onRequest} />
                    {service.id === 'education' && service.institution?.trim() && (
                      <ServiceAction service={service} onRequest={onRequest} institutional />
                    )}
                  </footer>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
