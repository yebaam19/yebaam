import { getTranslations } from 'next-intl/server'
import { getCityBusinessDisclosures } from '../../server/city-disclosures.server'

export async function CityBusinessDisclosures({ businessId }: { businessId: string }) {
  const t = await getTranslations('businesses.foodDetail')
  const info = await getCityBusinessDisclosures(businessId)
  if (!info) return null
  return <section className="mx-auto my-6 max-w-7xl rounded-xl border border-neutral-200 p-5 text-sm">
    <h2 className="mb-3 font-semibold">{t('supplierInfo')}</h2>
    <dl className="grid gap-2 sm:grid-cols-2">
      <div><dt className="text-neutral-500">{t('legalName')}</dt><dd>{info.legal_name}</dd></div>
      <div><dt className="text-neutral-500">{t('taxId')}</dt><dd>{info.tax_id}</dd></div>
      <div><dt className="text-neutral-500">{t('supplierAddress')}</dt><dd>{info.address}</dd></div>
      <div><dt className="text-neutral-500">{t('support')}</dt><dd>{info.phone}</dd></div>
    </dl>
    <p className="mt-3">{t('disclosure')}</p>
  </section>
}
