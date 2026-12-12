'use client'

import { useTranslations } from 'next-intl'

const selectClassName = 'min-w-0 w-full appearance-auto rounded-lg border border-gray-200 bg-gray-50 bg-none px-1 py-3 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none sm:px-3'

interface BirthDateFieldsProps {
  birthDay: string
  birthMonth: string
  birthYear: string
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void
}

export function daysInMonth(month: string, year: string) {
  return month ? new Date(Date.UTC(Number(year || 2000), Number(month), 0)).getUTCDate() : 31
}

export function BirthDateFields({ birthDay, birthMonth, birthYear, onChange }: BirthDateFieldsProps) {
  const t = useTranslations('auth')
  const currentYear = new Date().getFullYear()
  const months: Array<{ value: string; key: string }> = [
    { value: '1', key: 'signup.months.1' },
    { value: '2', key: 'signup.months.2' },
    { value: '3', key: 'signup.months.3' },
    { value: '4', key: 'signup.months.4' },
    { value: '5', key: 'signup.months.5' },
    { value: '6', key: 'signup.months.6' },
    { value: '7', key: 'signup.months.7' },
    { value: '8', key: 'signup.months.8' },
    { value: '9', key: 'signup.months.9' },
    { value: '10', key: 'signup.months.10' },
    { value: '11', key: 'signup.months.11' },
    { value: '12', key: 'signup.months.12' },
  ]

  return (
    <fieldset>
      <legend className="mb-2 block text-xs font-medium text-gray-600">{t('signup.birthDateLabel')}</legend>
      <div className="grid grid-cols-[1fr_2fr_1.3fr] gap-1 sm:gap-3">
        <select
          name="birthDay"
          aria-label={t('signup.dayPlaceholder')}
          value={birthDay}
          onChange={onChange}
          required
          className={selectClassName}
        >
          <option value="">{t('signup.dayPlaceholder')}</option>
          {Array.from({ length: daysInMonth(birthMonth, birthYear) }, (_, i) => i + 1).map((day) => (
            <option key={day} value={day}>
              {day}
            </option>
          ))}
        </select>

        <select
          name="birthMonth"
          aria-label={t('signup.monthPlaceholder')}
          value={birthMonth}
          onChange={onChange}
          required
          className={selectClassName}
        >
          <option value="">{t('signup.monthPlaceholder')}</option>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {t(m.key as Parameters<typeof t>[0])}
            </option>
          ))}
        </select>

        <select
          name="birthYear"
          aria-label={t('signup.yearPlaceholder')}
          value={birthYear}
          onChange={onChange}
          required
          className={selectClassName}
        >
          <option value="">{t('signup.yearPlaceholder')}</option>
          {Array.from({ length: 100 }, (_, i) => currentYear - i).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  )
}
