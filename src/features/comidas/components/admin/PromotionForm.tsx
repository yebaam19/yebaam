'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Plus, Pencil, Archive } from 'lucide-react'
import { deactivatePromotion } from '../../actions/promotion.actions'
import { PromotionFormFields } from './PromotionFormFields'
import type { Promotion } from '../../types'

interface Props {
  businessId: string
  promotions: Promotion[]
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT:    'bg-neutral-100 text-neutral-600',
  ACTIVE:   'bg-green-100 text-green-700',
  EXPIRED:  'bg-amber-100 text-amber-700',
  ARCHIVED: 'bg-red-50 text-red-600',
}

export function PromotionForm({ businessId, promotions }: Props) {
  const t = useTranslations('businesses.directoryContent')
  const locale = useLocale()
  const [showForm, setShowForm]         = useState(false)
  const [editing, setEditing]           = useState<Promotion | null>(null)
  const [isPending, start]              = useTransition()

  function handleArchive(promo: Promotion) {
    if (!confirm(t('archiveConfirm', { name: promo.title }))) return
    start(async () => {
      try {
        await deactivatePromotion(promo.id)
        toast.success(t('archived'))
      } catch {
        toast.error(t('archiveError'))
      }
    })
  }

  const isEditing = showForm || editing !== null

  return (
    <div className="space-y-6">
      {/* Lista existente */}
      {promotions.length > 0 && (
        <section aria-label={t('existingPromos')}>
          <h2 className="mb-4 text-base font-semibold text-neutral-900">
            {t('promotions')} ({promotions.length})
          </h2>
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white divide-y divide-neutral-100">
            {promotions.map((p) => (
              <div key={p.id} className="flex items-center gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-900">{p.title}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[p.status] ?? ''}`}>
                      {t(p.status)}
                    </span>
                    {p.starts_at && (
                      <span className="text-xs text-neutral-400">
                        {new Date(p.starts_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                        {p.ends_at ? ` → ${new Date(p.ends_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { setEditing(p); setShowForm(false) }}
                    aria-label={t('editNamed', { name: p.title })}
                    className="rounded-lg p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <Pencil size={14} />
                  </button>
                  {p.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleArchive(p)}
                      aria-label={t('archiveNamed', { name: p.title })}
                      className="rounded-lg p-2 text-neutral-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                    >
                      <Archive size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {promotions.length === 0 && !isEditing && (
        <div className="rounded-2xl border-2 border-dashed border-neutral-200 py-12 text-center">
          <p className="text-4xl" aria-hidden>🎁</p>
          <h2 className="mt-4 text-base font-semibold text-neutral-900">{t('noPromos')}</h2>
          <p className="mt-1 text-sm text-neutral-500">{t('promosHint')}</p>
        </div>
      )}

      {/* Formulario create/edit */}
      {isEditing ? (
        <PromotionFormFields
          key={editing?.id ?? 'new'}
          businessId={businessId}
          editing={editing}
          onCancel={() => { setShowForm(false); setEditing(null) }}
          onSaved={() => { setShowForm(false); setEditing(null) }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 px-4 py-4 text-sm font-medium text-neutral-600 transition hover:border-primary-400 hover:bg-primary-50 hover:text-primary-700"
        >
          <Plus size={16} aria-hidden />
          {t('addPromo')}
        </button>
      )}
    </div>
  )
}
