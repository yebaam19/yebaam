'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { createReview } from '../../../actions/review.actions'

const schema = z.object({
  rating:  z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional(),
})

interface Props { businessId: string }

export function BusinessWriteReview({ businessId }: Props) {
  const t = useTranslations('businesses.foodDetail')
  const [submitted, setSubmitted] = useState(false)
  type FormValues = z.infer<typeof schema>
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { rating: 5 },
  })

  const ratingVal = useWatch({ control, name: 'rating' })

  async function onSubmit(values: FormValues) {
    const fd = new FormData()
    fd.append('business_id', businessId)
    fd.append('rating', String(values.rating))
    if (values.comment) fd.append('comment', values.comment)
    try {
      await createReview(fd)
      toast.success(t('reviewThanks'))
      setSubmitted(true)
    } catch {
      toast.error(t('reviewError'))
    }
  }

  if (submitted) {
    return (
      <div className="rounded-[1.5rem] border border-primary-200 bg-primary-50 p-5 text-center shadow-sm">
        <p className="text-2xl">⭐</p>
        <p className="mt-2 font-semibold text-neutral-900">{t('reviewPosted')}</p>
        <p className="mt-1 text-sm text-neutral-500">{t('reviewHelps')}</p>
      </div>
    )
  }

  return (
    <div className="rounded-[1.5rem] border border-neutral-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">{t('writeReview')}</p>
      <h3 className="mt-2 text-lg font-semibold text-neutral-900">{t('experience')}</h3>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-neutral-700">{t('rating')}</label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <label key={s} className="cursor-pointer text-2xl leading-none">
                <input {...register('rating', { valueAsNumber: true })} type="radio" aria-label={t('stars', { count: s })} value={s} className="sr-only" />
                <span className={s <= Number(ratingVal) ? 'text-amber-400' : 'text-neutral-300'}>★</span>
              </label>
            ))}
          </div>
          {errors.rating && <p className="mt-1 text-xs text-red-500">{t('invalidRating')}</p>}
        </div>
        <div>
          <label htmlFor="review-comment" className="mb-1 block text-xs font-semibold text-neutral-700">{t('comment')}</label>
          <textarea id="review-comment" maxLength={2000} {...register('comment')} rows={3}
            className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-700 focus:outline-none focus:ring-1 focus:ring-primary-700"
            placeholder={t('commentHint')} />
          {errors.comment && <p className="mt-1 text-xs text-red-500">{t('invalidComment')}</p>}
        </div>
        <button type="submit" disabled={isSubmitting}
          className="w-full rounded-2xl bg-primary-700 py-3 text-sm font-semibold text-white transition hover:bg-primary-800 disabled:opacity-50">
          {isSubmitting ? t('publishing') : t('publishReview')}
        </button>
      </form>
    </div>
  )
}
