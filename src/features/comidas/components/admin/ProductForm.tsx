'use client'

import { useLocale, useTranslations } from 'next-intl'
import { formatProductPrice } from '@/features/comidas/lib/format-product-price'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { deactivateProduct } from '../../actions/product.actions'
import type { MenuWithCategories, Product } from '../../types'
import { Pencil, Trash2, Plus, ImagePlus } from 'lucide-react'
import { CategoryQuickCreate } from './product/CategoryQuickCreate'
import { ProductFormFields } from './product/ProductFormFields'
import { cfImageUrl } from '@/lib/cloudflare'

interface Props {
  businessId: string
  menus: MenuWithCategories[]
}

export function ProductForm({ businessId, menus }: Props) {
  const t = useTranslations('businesses.foodProducts')
  const locale = useLocale()
  const [showForm, setShowForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [isPending, startTransition] = useTransition()

  const allProducts = menus.flatMap((m) => m.categories.flatMap((c) => c.products ?? []))
  const allCategories = menus.flatMap((m) => m.categories)

  function handleDeactivate(productId: string, productName: string) {
    if (!confirm(t('confirmDeactivate', { name: productName }))) return
    startTransition(async () => {
      try {
        await deactivateProduct(productId)
        toast.success(t('deactivated'))
      } catch {
        toast.error(t('errorDeactivate'))
      }
    })
  }

  const isEditing = showForm || editingProduct !== null

  return (
    <div className="space-y-6">
      {/* Lista de productos */}
      {allProducts.length > 0 && (
        <section aria-label={t('existingProducts')}>
          <h2 className="mb-4 text-base font-semibold text-neutral-900">
            {t('products')} ({allProducts.length})
          </h2>
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white divide-y divide-neutral-100">
            {allProducts.map((product) => (
              <div key={product.id} className="flex items-center gap-4 px-5 py-4">
                {product.cf_image_id ? (
                  <img
                    src={cfImageUrl(product.cf_image_id) ?? ''}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-lg border border-neutral-200 object-cover"
                    decoding="async"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-neutral-200 text-neutral-300">
                    <ImagePlus size={16} aria-hidden />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-900">{product.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {formatProductPrice(product.price, product.currency, locale)}
                    {product.short_description ? ` · ${product.short_description}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { setEditingProduct(product); setShowForm(false) }}
                    aria-label={t('editNamed', { name: product.name })}
                    className="rounded-lg p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDeactivate(product.id, product.name)}
                    aria-label={t('deactivateNamed', { name: product.name })}
                    className="rounded-lg p-2 text-neutral-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {allProducts.length === 0 && !isEditing && (
        <div className="rounded-2xl border-2 border-dashed border-neutral-200 py-12 text-center">
          <p className="text-4xl" aria-hidden>🍽️</p>
          <h2 className="mt-4 text-base font-semibold text-neutral-900">{t('noProducts')}</h2>
          <p className="mt-1 text-sm text-neutral-500">{t('addFirst')}</p>
        </div>
      )}

      {/* Sin categorías de menú, no hay nada que el formulario de producto pueda
          guardar — se muestra la creación rápida de categoría en su lugar,
          nunca anidada dentro de un <form> de producto. */}
      {allCategories.length === 0 ? (
        <CategoryQuickCreate businessId={businessId} />
      ) : isEditing ? (
        <ProductFormFields
          key={editingProduct?.id ?? 'new'}
          businessId={businessId}
          menus={menus}
          editing={editingProduct}
          onCancel={() => { setShowForm(false); setEditingProduct(null) }}
          onSaved={() => { setShowForm(false); setEditingProduct(null) }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 px-4 py-4 text-sm font-medium text-neutral-600 transition hover:border-primary-400 hover:bg-primary-50 hover:text-primary-700"
        >
          <Plus size={16} aria-hidden />
          {t('addProduct')}
        </button>
      )}
    </div>
  )
}
