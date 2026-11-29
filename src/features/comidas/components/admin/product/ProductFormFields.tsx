'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { X, ImagePlus } from 'lucide-react'
import { createProduct, updateProduct } from '../../../actions/product.actions'
import type { MenuWithCategories, Product } from '../../../types'
import { CategoryQuickCreate } from './CategoryQuickCreate'
import { uploadService } from '@/lib/service/upload.service'
import { cfImageUrl } from '@/lib/cloudflare'

function toSlug(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
}

const INPUT = 'w-full rounded-xl border border-neutral-200 px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20'
const LABEL = 'mb-1.5 block text-sm font-medium text-neutral-700'

export function ProductFormFields({
  businessId, menus, editing, onCancel, onSaved,
}: {
  businessId: string
  menus: MenuWithCategories[]
  editing: Product | null
  onCancel: () => void
  onSaved: () => void
}) {
  const t = useTranslations('businesses.foodProducts')
  const [isPending, startTransition] = useTransition()
  const originalCurrency = editing ? (editing.currency?.trim().toUpperCase() || 'COP') : 'USD'
  const [currency, setCurrency] = useState(originalCurrency)
  const [name, setName] = useState(editing?.name ?? '')
  const [slug, setSlug] = useState(editing?.slug ?? '')
  const [slugEdited, setSlugEdited] = useState(!!editing?.slug)
  const [showNewCategory, setShowNewCategory] = useState(false)
  const [cfImageId, setCfImageId] = useState<string | null>(editing?.cf_image_id ?? null)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const allCategories = menus.flatMap((m) => m.categories)

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploadingImage(true)
    try {
      const { id } = await uploadService.uploadImage(file)
      setCfImageId(id)
    } catch {
      toast.error(t('uploadError'))
    } finally {
      setIsUploadingImage(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  function handleNameChange(v: string) {
    setName(v)
    if (!slugEdited) setSlug(toSlug(v))
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set('business_id', businessId)
    fd.set('slug', slug)
    if (cfImageId) fd.set('cf_image_id', cfImageId)
    startTransition(async () => {
      try {
        if (editing) {
          await updateProduct(editing.id, fd)
          toast.success(t('updated'))
        } else {
          await createProduct(fd)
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
          {editing ? t('editProduct') : t('newProduct')}
        </h3>
        <button type="button" onClick={onCancel} aria-label={t('cancel')} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100">
          <X size={16} />
        </button>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="prod-category" className={LABEL}>{t('category')} <span className="text-red-500">*</span></label>
          <button
            type="button"
            onClick={() => setShowNewCategory((v) => !v)}
            className="mb-1.5 text-xs font-medium text-primary-600 hover:text-primary-700"
          >
            {showNewCategory ? t('cancel') : t('newCategory')}
          </button>
        </div>
        {showNewCategory ? (
          <CategoryQuickCreate
            businessId={businessId}
            compact
            onCreated={() => setShowNewCategory(false)}
          />
        ) : (
          <select id="prod-category" name="category_id" defaultValue={editing?.category_id ?? ''} required className={INPUT}>
            <option value="">{t('selectCategory')}</option>
            {allCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
      </div>

      <div>
        <label className={LABEL}>{t('photo')}</label>
        <div className="flex items-center gap-4">
          {cfImageId ? (
            <img
              src={cfImageUrl(cfImageId) ?? ''}
              alt=""
              className="h-20 w-20 shrink-0 rounded-xl border border-neutral-200 object-cover"
              decoding="async"
              loading="lazy"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-neutral-200 text-neutral-300">
              <ImagePlus size={22} aria-hidden />
            </div>
          )}
          <div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              disabled={isUploadingImage}
              className="hidden"
              id="prod-image-input"
            />
            <label
              htmlFor="prod-image-input"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              {isUploadingImage ? t('uploading') : cfImageId ? t('changePhoto') : t('uploadPhoto')}
            </label>
            <p className="mt-1 text-xs text-neutral-400">{t('photoHint')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="prod-name" className={LABEL}>{t('name')} <span className="text-red-500">*</span></label>
          <input id="prod-name" name="name" required value={name} onChange={(e) => handleNameChange(e.target.value)} placeholder={t('nameExample')} className={INPUT} />
        </div>
        <div>
          <label htmlFor="prod-slug" className={LABEL}>Slug</label>
          <input
            id="prod-slug"
            value={slug}
            onChange={(e) => { setSlug(e.target.value); setSlugEdited(true) }}
            placeholder="pasta-primavera"
            className={INPUT + ' font-mono text-xs'}
            aria-describedby="slug-hint"
          />
          <p id="slug-hint" className="mt-1 text-xs text-neutral-400">{t('slugHint')}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="prod-price" className={LABEL}>{t('price')} <span className="text-red-500">*</span></label>
          <input id="prod-price" name="price" type="number" step="0.01" min="0" required key={currency} defaultValue={currency === originalCurrency ? editing?.price : undefined} placeholder="0.00" className={INPUT} />
        </div>
        <div>
          <label htmlFor="prod-currency" className={LABEL}>{t('currency')}</label>
          <select id="prod-currency" name="currency" value={currency} onChange={(event) => setCurrency(event.target.value)} className={INPUT}>
            <option value="USD">USD</option>
            {originalCurrency !== 'USD' && (
              <option value={originalCurrency}>{originalCurrency}</option>
            )}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="prod-desc" className={LABEL}>{t('shortDescription')}</label>
        <input id="prod-desc" name="short_description" defaultValue={editing?.short_description ?? ''} placeholder={t('descriptionExample')} className={INPUT} />
      </div>

      <button
        type="submit"
        disabled={isPending || allCategories.length === 0}
        className="w-full rounded-2xl bg-primary-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-800 disabled:opacity-60 disabled:cursor-wait"
      >
        {isPending ? t('saving') : editing ? t('saveChanges') : t('createProduct')}
      </button>
    </form>
  )
}
