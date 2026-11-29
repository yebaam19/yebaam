'use client'

import { useTranslations } from 'next-intl'
import { Megaphone } from 'lucide-react'
import { CreateBusinessPostButton } from './CreateBusinessPostButton'

interface Props {
  businessId: string
  businessName: string
  businessSlug: string
  followersCount: number
}

export function DashboardEmptyState({ businessId, businessName, businessSlug }: Props) {
  const t = useTranslations('businesses.directoryAdmin')
  return (
    <div className="rounded-3xl border border-dashed border-primary-200 bg-gradient-to-br from-primary-50 via-white to-secondary-50/30 p-8 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100">
        <Megaphone size={26} className="text-primary-700" aria-hidden="true" />
      </div>

      <h2 className="text-xl font-bold text-neutral-950">
        {t('empty', { name: businessName })}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-neutral-600">
        {t('emptyHint')}
      </p>

      <div className="mt-6">
        <CreateBusinessPostButton businessId={businessId} businessName={businessName} businessSlug={businessSlug} />
      </div>

    </div>
  )
}
