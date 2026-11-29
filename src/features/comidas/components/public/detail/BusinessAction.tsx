'use client'

import { useId, useRef, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { businessAction } from '../../../lib/business-contact'
import type { Business } from '../../../types'

export function OutboundAction({ href, children, className }: {
  href: string
  children: ReactNode
  className?: string
}) {
  const t = useTranslations('businesses.foodDetail')
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()
  const web = /^https?:/.test(href)
  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={messageId}
        className="fixed inset-0 m-auto w-[min(90vw,27rem)] rounded-2xl border border-neutral-200 bg-white p-6 text-left text-neutral-900 shadow-xl backdrop:bg-black/50">
        <h2 id={titleId} className="text-lg font-bold">{t('leaving')}</h2>
        <p id={messageId} className="mt-2 text-sm leading-6">{t('outboundNotice')}</p>
        <p className="mt-2 break-all text-sm text-neutral-500">{web ? new URL(href).host : href}</p>
        <div className="mt-5 flex justify-end gap-4">
          <button type="button" className="rounded-lg px-2" onClick={() => dialog.current?.close()}>{t('cancel')}</button>
          <a href={href} target={web ? '_blank' : undefined} rel={web ? 'noopener noreferrer' : undefined}
            className="rounded-lg bg-primary-700 px-4 py-2 font-semibold text-white" onClick={() => dialog.current?.close()}>
            {t('continue')}
          </a>
        </div>
      </dialog>
    </>
  )
}

export function BusinessAction({ business }: { business: Business }) {
  const t = useTranslations('businesses.foodDetail')
  const action = businessAction(business)
  if (!action) return <span className="self-center text-sm text-neutral-500">{t('contactMissing')}</span>
  return (
    <OutboundAction href={action.href} className="relative z-20 inline-flex flex-1 items-center justify-center rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-800">
      {t(action.kind)}
    </OutboundAction>
  )
}
