import { useState } from 'react'
import { Award, Check, GraduationCap, Megaphone, Store, X } from 'lucide-react'
import type { Benefit, Plan, Service } from './catalog'

const icons = new Map([
  ['education', GraduationCap], ['award', Award], ['business', Store], ['ads', Megaphone],
])

function OfferButton({ label }: { label: string }) {
  return (
    <button disabled className="w-full rounded-lg bg-primary-900 px-3 py-2 text-sm font-medium text-white">
      {label}
    </button>
  )
}

function Feature({ name, included = true }: { name: string; included?: boolean }) {
  const Icon = included ? Check : X
  return (
    <li className={included ? 'flex gap-2' : 'flex gap-2 text-neutral-500 dark:text-neutral-400'}>
      <Icon aria-hidden size={17} className={included ? 'shrink-0 text-primary-700' : 'shrink-0'} />
      <span><span className="sr-only">{included ? 'Incluido' : 'No incluido'}: </span>{name}</span>
    </li>
  )
}

interface Props {
  plans: Plan[]
  benefits: Benefit[]
  services: Service[]
  title: string
}

export function CatalogPreview({ plans, benefits, services, title }: Props) {
  const [annual, setAnnual] = useState(false)
  const visible = services.filter(service => service.visible)
  return (
    <div className="@container text-sm [overflow-wrap:anywhere]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-semibold">Planes de suscripción</h3>
        <div className="flex rounded-full bg-neutral-100 p-1 dark:bg-neutral-800">
          {['Mensual', 'Anual'].map((label, index) => (
            <button key={label} aria-pressed={annual === (index === 1)} onClick={() => setAnnual(index === 1)}
              className="rounded-full px-5 py-2 font-medium aria-pressed:bg-primary-900 aria-pressed:text-white">
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 @3xl:grid-cols-4">
        {plans.map((plan, index) => {
          const amount = annual ? plan.annual : plan.monthly
          return (
            <article key={index} className={'grid grid-rows-subgrid row-span-4 rounded-xl border p-4 ' +
              (plan.badge ? 'border-primary-700 bg-primary-50 dark:bg-primary-900/30' : 'border-neutral-200 dark:border-neutral-700')}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <h4 className="text-lg font-semibold">{plan.name}</h4>
                  {plan.badge && <span className="rounded-full bg-primary-200 px-2 py-1 text-xs text-primary-900">{plan.badge}</span>}
                </div>
                <p className="mt-2">{plan.description}</p>
              </div>
              <p className="font-semibold tabular-nums">
                {!amount ? 'Por definir' : Number(amount) === 0 ? 'Gratis' : (
                  <><span className="text-xl">{Number(amount).toLocaleString('es-CO', { maximumFractionDigits: 2 })}</span> {plan.currency} / {annual ? 'año' : 'mes'}</>
                )}
              </p>
              <ul className="space-y-2 border-t border-neutral-300/60 pt-4">
                {benefits.map(row => <Feature key={row.id} name={row.name} included={row.included[index]} />)}
              </ul>
              <OfferButton label={plan.action} />
            </article>
          )
        })}
      </div>
      {visible.length > 0 && (
        <section className="mt-9">
          <h3 className="text-xl font-semibold">{title}</h3>
          <p className="mb-5 mt-1">Puedes solicitar cada servicio por separado, sin contratar un plan.</p>
          <div className="grid gap-4 @2xl:grid-cols-2">
            {visible.map(service => {
              const Icon = icons.get(service.icon) ?? Store
              return (
                <article key={service.id} className="flex flex-col gap-3 border-t border-neutral-300 py-5 dark:border-neutral-700">
                  <div className="flex items-center gap-3">
                    <Icon aria-hidden className="shrink-0 text-primary-800 dark:text-primary-300" />
                    <div>
                      <p className="text-xs">{service.audience}</p>
                      <h4 className="text-lg font-semibold">{service.name}</h4>
                    </div>
                  </div>
                  <p>{service.description}</p>
                  <ul className="space-y-1">
                    {service.items.split('\n').filter(item => item.trim()).map((item, i) => <Feature key={i} name={item} />)}
                  </ul>
                  <strong className="mt-auto">{service.price}</strong>
                  <div className="flex flex-wrap items-start gap-2">
                    <OfferButton label={service.action} />
                    {service.institution && <OfferButton label={service.institution} />}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
