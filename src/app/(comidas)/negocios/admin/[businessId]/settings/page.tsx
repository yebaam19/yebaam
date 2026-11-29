import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { requireSession } from '@/lib/auth'
import { getBusinessById, getMyAdminRecord } from '@/features/comidas/server/business.server'
import type { DirectoryDetails } from '@/features/comidas/lib/directory-details'
import { DirectorySettings } from '@/features/comidas/components/admin/settings/DirectorySettings'
import { BusinessForm } from '@/features/comidas/components/admin/BusinessForm'
import { PermissionDenied } from '@/features/comidas/components/admin/shared/PermissionDenied'
import { PageHeader } from '@/features/comidas/components/admin/shared/PageHeader'
import { BusinessStatusToggle } from '@/features/comidas/components/admin/settings/BusinessStatusToggle'

interface Props {
  params: Promise<{ businessId: string }>
}

export default async function AdminSettingsPage({ params }: Props) {
  await requireSession()
  const t = await getTranslations('businesses.directoryProfile')
  const { businessId } = await params

  const [business, adminRecord] = await Promise.all([
    getBusinessById(businessId),
    getMyAdminRecord(businessId),
  ])
  if (!business) notFound()
  if (!adminRecord?.can_edit_business) {
    return <PermissionDenied businessId={businessId} section="settings" />
  }

  const storedZone = (business as DirectoryDetails).time_zone
  const zones = Array.from(new Set(['UTC', ...(storedZone ? [storedZone] : []), ...Intl.supportedValuesOf('timeZone')]))
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <PageHeader
        title={t('settings')}
        subtitle={business.name}
      />

      {/* Estado del negocio */}
      <section className="mb-10">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          {t('status')}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-neutral-900">{t('visible')}</p>
              <p className="mt-0.5 text-xs text-neutral-500">
                {t('visibilityHint')}
              </p>
            </div>
            <BusinessStatusToggle
              businessId={businessId}
              isActive={business.is_active}
            />
          </div>
        </div>
      </section>

      <DirectorySettings business={business} zones={zones} />

      {/* Perfil del negocio */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-neutral-500">
          {t('profile')}
        </h2>
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
          <BusinessForm business={business} />
        </div>
      </section>
    </main>
  )
}
