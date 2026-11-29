'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { createPromotion, updatePromotion } from '../../actions/promotion.actions'
import type { Promotion } from '../../types'

function toSlug(str: string) {
  return str.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 100)
}

const INPUT = 'w-full rounded-xl border border-neutral-200 px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20'
const LABEL = 'mb-1.5 block text-sm font-medium text-neutral-700'

export function PromotionFormFields({
  businessId, editing, onCancel, onSaved,
}: {
  businessId: string
  editing: Promotion | null
  onCancel: () => void
  onSaved: () => void
}) {
  const t = useTranslations('businesses.directoryContent')
  const [isPending, start] = useTransition()
  const [title, setTitle] = useState(editing?.title ?? '')
  const [slug, setSlug]   = useState(editing?.slug ?? '')
  const [slugEdited, setSlugEdited] = useState(!!editing?.slug)

  function handleTitleChange(v: string) {
    setTitle(v)
    if (!slugEdited) setSlug(toSlug(v))
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set('business_id', businessId)
    fd.set('slug', slug)
    start(async () => {
      try {
        if (editing) {
          await updatePromotion(editing.id, fd)
          toast.success(t('updated'))
        } else {
          await createPromotion(fd)
          toast.success(t('created'))
        }
        onSaved()
      } catch {
        toast.error(t('saveError'))
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-primary-200 bg-primary-50/30 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-neutral-900">
          {editing ? t('edit') : t('new')}
        </h3>
        <button type="button" onClick={onCancel} aria-label={t('cancel')} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="promo-title" className={LABEL}>{t('title')} <span className="text-red-500">*</span></label>
          <input id="promo-title" name="title" required value={title} onChange={(e) => handleTitleChange(e.target.value)} placeholder={t('titleEx')} className={INPUT} />
        </div>
        <div>
          <label htmlFor="promo-slug" className={LABEL}>Slug</label>
          <input
            id="promo-slug"
            value={slug}
            onChange={(e) => { setSlug(e.target.value); setSlugEdited(true) }}
            placeholder={t('slugEx')}
            className={INPUT + ' font-mono text-xs'}
          />
        </div>
      </div>

      <div>
        <label htmlFor="promo-desc" className={LABEL}>{t('description')}</label>
        <textarea id="promo-desc" name="description" rows={3} defaultValue={editing?.description ?? ''} placeholder={t('descriptionEx')} className={INPUT + ' resize-none'} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="promo-starts" className={LABEL}>{t('start')}</label>
          <input id="promo-starts" name="starts_at" type="date" defaultValue={editing?.starts_at?.slice(0, 10) ?? ''} className={INPUT} />
        </div>
        <div>
          <label htmlFor="promo-ends" className={LABEL}>{t('end')}</label>
          <input id="promo-ends" name="ends_at" type="date" defaultValue={editing?.ends_at?.slice(0, 10) ?? ''} className={INPUT} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="promo-cta-label" className={LABEL}>{t('ctaLabel')}</label>
          <input id="promo-cta-label" name="cta_label" defaultValue={editing?.cta_label ?? ''} placeholder={t('viewOffer')} className={INPUT} />
        </div>
        <div>
          <label htmlFor="promo-cta-url" className={LABEL}>{t('ctaUrl')}</label>
          <input id="promo-cta-url" name="cta_url" type="url" defaultValue={editing?.cta_url ?? ''} placeholder="https://…" className={INPUT} />
        </div>
      </div>

      {editing && (
        <div>
          <label htmlFor="promo-status" className={LABEL}>{t('status')}</label>
          <select id="promo-status" name="status" defaultValue={editing.status} className={INPUT}>
            <option value="DRAFT">{t('DRAFT')}</option>
            <option value="ACTIVE">{t('ACTIVE')}</option>
            <option value="EXPIRED">{t('EXPIRED')}</option>
            <option value="ARCHIVED">{t('ARCHIVED')}</option>
          </select>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-2xl bg-primary-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-800 disabled:opacity-60 disabled:cursor-wait"
      >
        {isPending ? t('saving') : editing ? t('save') : t('create')}
      </button>
    </form>
  )
}
