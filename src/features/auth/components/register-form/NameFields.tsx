'use client'

import { useTranslations } from 'next-intl'

interface NameFieldsProps {
  firstName: string
  lastName: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function NameFields({ firstName, lastName, onChange }: NameFieldsProps) {
  const t = useTranslations('auth')
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <input
        type="text"
        name="firstName"
        aria-label={t('signup.firstNamePlaceholder')}
        autoComplete="given-name"
        value={firstName}
        onChange={onChange}
        placeholder={t('signup.firstNamePlaceholder')}
        required
        className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 transition-all placeholder:text-gray-400 focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none"
      />
      <input
        type="text"
        name="lastName"
        aria-label={t('signup.lastNamePlaceholder')}
        autoComplete="family-name"
        value={lastName}
        onChange={onChange}
        placeholder={t('signup.lastNamePlaceholder')}
        required
        className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 transition-all placeholder:text-gray-400 focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none"
      />
    </div>
  )
}
