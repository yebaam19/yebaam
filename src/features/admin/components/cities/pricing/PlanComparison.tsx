import { useState, type CSSProperties } from 'react'
import { Check, Star, X } from 'lucide-react'
import { Button } from '@/ui/Button'
import type { Benefit, Offer, Plan } from './catalog'

interface Props {
  plans: Plan[]
  benefits: Benefit[]
  onRequest?: (offer: Offer) => void
}

function PlanPrice({ plan, annual }: { plan: Plan; annual: boolean }) {
  const amount = annual ? plan.annual : plan.monthly
  if (!amount) return null
  const value = Number(amount).toLocaleString('es-CO', { maximumFractionDigits: 2 })
  return (
    <p className="mt-2 font-semibold tabular-nums">
      {Number(amount) === 0 ? 'Gratis' : `${value} ${plan.currency} / ${annual ? 'año' : 'mes'}`}
    </p>
  )
}

export function PlanComparison({ plans, benefits, onRequest }: Props) {
  const monthlyAvailable = plans.some(plan => plan.frequency !== 'annual')
  const annualAvailable = plans.some(plan => plan.frequency !== 'monthly')
  const [annual, setAnnual] = useState(!monthlyAvailable)
  const period = annual ? 'annual' : 'monthly'
  const compact = !benefits.length && plans.every(plan => !plan.description && !plan.badge && !plan.monthly && !plan.annual)
  const tracks = benefits.length ? `auto repeat(${benefits.length}, auto) auto` : 'auto auto'

  return (
    <section aria-label="Comparación de planes"
      style={{ '--tracks': tracks } as CSSProperties}
      className="grid gap-3 @3xl:grid-flow-col @3xl:grid-cols-[1.3fr_repeat(4,minmax(0,1fr))] @3xl:grid-rows-(--tracks) @3xl:gap-0 @3xl:overflow-hidden @3xl:rounded-2xl @3xl:border @3xl:bg-white dark:@3xl:bg-neutral-900">
      <div className="@3xl:row-[1/-1] @3xl:grid @3xl:grid-rows-subgrid">
        <div className={'flex flex-wrap items-center justify-between gap-3 @3xl:flex-col @3xl:items-start @3xl:justify-center @3xl:p-3 @5xl:p-5 ' +
          (compact ? '@3xl:row-[1/-1]' : '')}>
          <h2 className="text-xl font-semibold @3xl:text-lg @5xl:text-xl">Planes de suscripción</h2>
          {(!monthlyAvailable || !annualAvailable) && <span>{annual ? 'Pago anual' : 'Pago mensual'}</span>}
          {monthlyAvailable && annualAvailable && <div role="group" aria-label="Frecuencia de la suscripción"
            className="inline-flex max-w-full rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800">
            {['Mensual', 'Anual'].map((label, index) => (
              <button type="button" key={label} aria-pressed={annual === (index === 1)} onClick={() => setAnnual(index === 1)}
                className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium @3xl:px-2 @5xl:px-3 text-neutral-600 hover:text-primary-800 focus-visible:outline-primary-800 aria-pressed:bg-secondary-100 aria-pressed:text-primary-900 dark:text-neutral-300 dark:aria-pressed:bg-primary-900 dark:aria-pressed:text-secondary-200">
                {label}
              </button>
            ))}
          </div>}
        </div>
        {benefits.map(row => (
          <div key={row.id} aria-hidden className="hidden items-center border-t px-5 py-3 text-sm font-medium @3xl:flex">
            {row.name}
          </div>
        ))}
        {!compact && (
          <p className="hidden items-center border-t px-5 text-sm text-neutral-600 @3xl:flex dark:text-neutral-300">
            {annual ? 'Solicitud anual' : 'Solicitud mensual'}
          </p>
        )}
      </div>
      {plans.map((plan, index) => {
        const available = !plan.frequency || plan.frequency === 'both' || plan.frequency === period
        const action = available ? plan.action : annual ? 'Solo mensual' : 'Solo anual'
        return (
          <article key={index} className={'grid min-w-0 rounded-2xl border @3xl:row-[1/-1] @3xl:grid-rows-subgrid @3xl:rounded-none @3xl:border-0 @3xl:border-l ' +
            (compact ? 'grid-cols-[1fr_auto] items-center @3xl:grid-cols-1 ' : '') +
            (plan.badge ? 'bg-primary-50 dark:bg-primary-900/25' : 'bg-white dark:bg-neutral-900')}>
            <div className={'p-4 @3xl:px-3 @3xl:text-center ' + (compact ? '@3xl:pb-0' : '@3xl:py-5')}>
              <div className="flex flex-wrap items-center gap-2 @3xl:justify-center">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {plan.badge && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary-100 px-2 py-1 text-xs font-medium text-primary-900">
                    <Star aria-hidden size={13} className="shrink-0 fill-secondary-500 text-secondary-500" />{plan.badge}
                  </span>
                )}
              </div>
              {plan.description && <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-300">{plan.description}</p>}
              {available && <PlanPrice plan={plan} annual={annual} />}
              {available && annual && plan.annualBadge && <p className="mt-1 font-medium">{plan.annualBadge}</p>}
            </div>
            {benefits.map(row => {
              const included = row.included[index]
              const Mark = included ? Check : X
              return (
                <div key={row.id} className="flex items-center gap-2 px-4 py-1 @3xl:justify-center @3xl:border-t @3xl:py-3">
                  <Mark aria-hidden size={18} strokeWidth={2.5} className={included
                    ? 'shrink-0 text-primary-800 dark:text-primary-300' : 'shrink-0 text-neutral-400 dark:text-neutral-500'} />
                  <span className={'@3xl:sr-only ' + (included ? '' : 'text-neutral-500 dark:text-neutral-400')}>
                    <span className="sr-only">{included ? 'Incluido' : 'No incluido'}: </span>{row.name}
                  </span>
                </div>
              )
            })}
            <div className={'flex items-center @3xl:px-2 ' + (compact ? 'p-3' : 'p-4 @3xl:border-t')}>
              <Button {...(plan.badge ? { color: 'brand' } : { outline: true })}
                className="w-full cursor-pointer! px-3! text-sm font-medium disabled:cursor-default!"
                disabled={!onRequest || !available} aria-label={action + ' ' + plan.name}
                onClick={() => onRequest?.({ kind: period, id: String(index), name: plan.name,
                  url: annual ? plan.annualUrl : plan.monthlyUrl })}>
                {action}
              </Button>
            </div>
          </article>
        )
      })}
    </section>
  )
}
