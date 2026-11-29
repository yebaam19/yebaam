'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { createBusiness, updateBusiness } from '../../actions/business.actions'
import type { Business } from '../../types'

const categories = ['RESTAURANT','CAFE','BAKERY','PIZZA','FAST_FOOD','ICE_CREAM','BAR','SEAFOOD','SUSHI','VEGAN']
const contactFields = ['city','address','phone','whatsapp','email','website'] as const
const socialFields = ['instagram','facebook','tiktok'] as const
const field = 'mt-1 block w-full rounded-xl border border-neutral-300 px-3 py-2'

function toSlug(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').replace(/[\s-]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
}

export function BusinessForm({ business }: { business?: Business }) {
  const t = useTranslations('businesses.directoryProfile')
  const search = useTranslations('businesses.directorySearch')
  const settings = useTranslations('businesses.directorySettings')
  const router = useRouter()
  const [pending, start] = useTransition()
  const [slug, setSlug] = useState(business?.slug ?? '')
  const [edited, setEdited] = useState(Boolean(business))
  const [error, setError] = useState(false)
  const choices = business?.category && !categories.includes(business.category) ? [business.category, ...categories] : categories

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    for (const [key, value] of data) if (typeof value === 'string') data.set(key, value.trim())
    setError(false)
    start(async () => {
      try {
        if (business) {
          await updateBusiness(business.id, data)
          toast.success(settings('saved'))
        } else {
          const created = await createBusiness(data)
          toast.success(t('created'))
          router.push(`/negocios/admin/${created.id}/settings`)
        }
      } catch {
        setError(true)
      }
    })
  }

  return <form onSubmit={submit} aria-label={business ? t('edit') : t('create')} className="space-y-4">
    <label className="block">{t('name')}<input className={field} name="name" defaultValue={business?.name}
      required minLength={2} maxLength={120} onChange={e => { if (!edited) setSlug(toSlug(e.target.value)) }} /></label>
    <label className="block">{t('slug')}<input className={field} name="slug" value={slug} minLength={2}
      required maxLength={80} pattern="[a-z0-9\-]+" title={t('slugHint')} onChange={e => { setEdited(true); setSlug(e.target.value) }} /></label>
    <label className="block">{search('category')}<select className={field} name="category" defaultValue={business?.category ?? ''} required>
      <option disabled value="">—</option>{choices.map(id => <option value={id} key={id}>{search.has('categories.' + id) ? search('categories.' + id) : id}</option>)}
    </select></label>
    <label className="block">{t('description')}<textarea name="description" className={field} defaultValue={business?.description ?? ''} maxLength={Math.max(300, business?.description?.length ?? 0)} /></label>
    <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 font-semibold">{t('contact')}</legend>
      {contactFields.map(key => <label key={key}>{t(key)}
        <input className={field} name={key} defaultValue={business?.[key] ?? ''}
          type={key === 'email' ? 'email' : key === 'website' ? 'url' : key === 'phone' || key === 'whatsapp' ? 'tel' : 'text'} />
      </label>)}
    </fieldset>
    <details><summary className="cursor-pointer font-semibold">{t('social')}</summary>
      {socialFields.map(key => <label key={key} className="my-2 block capitalize">{key}
        <input className={field} name={key} defaultValue={business?.[key] ?? ''} /></label>)}
    </details>
    {error && <p role="alert">{settings('failed')}</p>}
    <button disabled={pending} className="rounded-xl bg-primary-700 px-5 py-3 font-semibold text-white">{business ? settings('save') : t('create')}</button>
  </form>
}
