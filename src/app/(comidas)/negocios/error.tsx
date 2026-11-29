'use client'

import { useTranslations } from 'next-intl'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('businesses.foodDetail')
  return (
    <main className="container mx-auto px-4 py-8 text-center">
      <p className="text-destructive mb-4">{t('directoryError')}</p>
      <button onClick={reset} className="underline">{t('retry')}</button>
    </main>
  )
}
