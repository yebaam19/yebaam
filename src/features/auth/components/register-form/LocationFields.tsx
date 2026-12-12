'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import Country from 'country-state-city/lib/country'

const COUNTRIES = Country.getAllCountries().sort((a, b) => a.name.localeCompare(b.name, 'es'))

type StateRow = { name: string; isoCode: string }
interface LocationCatalog {
  states: StateRow[]
  cities: Record<string, string[]>
}

interface LocationFieldsProps {
  country: string
  state: string
  city: string
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void
}

function emit(
  onChange: LocationFieldsProps['onChange'],
  name: string,
  value: string,
) {
  onChange({
    target: { name, value },
  } as React.ChangeEvent<HTMLSelectElement>)
}

export function LocationFields({ country, state, city, onChange }: LocationFieldsProps) {
  const t = useTranslations('auth')
  const [loaded, setLoaded] = useState<{ country: string; catalog: LocationCatalog } | null>(null)

  useEffect(() => {
    if (!country) emit(onChange, 'country', 'CO')
  }, [country, onChange])

  useEffect(() => {
    if (!country) return
    const controller = new AbortController()
    async function load() {
      let catalog: LocationCatalog = { states: [], cities: {} }
      try {
        const url = `/signup-locations/${process.env.NEXT_PUBLIC_SIGNUP_LOCATIONS_VERSION}/${encodeURIComponent(country)}.json`
        const response = await fetch(url, { signal: controller.signal })
        if (response.ok) catalog = await response.json()
      } catch { /* Preserve free-text entry if the catalogue cannot be loaded. */ }
      if (!controller.signal.aborted) setLoaded({ country, catalog })
    }
    void load()
    return () => controller.abort()
  }, [country])

  const catalog = loaded?.country === country ? loaded.catalog : null
  const states = useMemo(() => [...(catalog?.states ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'es')), [catalog])
  const cities = useMemo(() => {
    const names = catalog?.cities[state]
    return Array.isArray(names) ? [...names].sort((a, b) => a.localeCompare(b, 'es')) : []
  }, [catalog, state])
  const isLoadingStates = Boolean(country) && !catalog
  const isLoadingCities = Boolean(state) && isLoadingStates

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e)
    emit(onChange, 'state', '')
    emit(onChange, 'city', '')
  }

  const handleStateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    emit(onChange, 'city', '')
    onChange(e)
  }

  const noStatesAvailable = !isLoadingStates && country && states.length === 0
  // A `required` select with zero real options can never be satisfied and
  // blocks the whole form — fall back to free text (dataset gap or failed load).
  const noCitiesAvailable = catalog && Boolean(state) && cities.length === 0

  return (
    <div>
      <label htmlFor="country" className="mb-2 block text-xs font-medium text-gray-600">{t('signup.countryLabel')}</label>
      <div className="space-y-3">
        <select
          id="country"
          name="country"
          value={country || 'CO'}
          onChange={handleCountryChange}
          required
          className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none"
        >
          {COUNTRIES.map((c) => (
            <option key={c.isoCode} value={c.isoCode}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>

        <label htmlFor="state" className="mb-2 block text-xs font-medium text-gray-600">
          {noStatesAvailable ? t('signup.stateLabelRegion') : t('signup.stateLabelDepartment')}
        </label>
        {noStatesAvailable ? (
          <input
            type="text"
            id="state"
            name="state"
            value={state}
            onChange={onChange}
            required
            placeholder={t('signup.statePlaceholderInput')}
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 placeholder:text-gray-400 transition-all focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none"
          />
        ) : (
          <select
            id="state"
            name="state"
            value={state}
            onChange={handleStateChange}
            required
            disabled={isLoadingStates}
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100"
          >
            <option value="">
              {isLoadingStates ? t('signup.statePlaceholderLoading') : t('signup.statePlaceholderSelect')}
            </option>
            {states.map((s) => (
              <option key={s.isoCode} value={s.isoCode}>
                {s.name}
              </option>
            ))}
          </select>
        )}

        <label htmlFor="city" className="mb-2 block text-xs font-medium text-gray-600">{t('signup.cityLabel')}</label>
        {noStatesAvailable || noCitiesAvailable ? (
          <input
            type="text"
            id="city"
            name="city"
            value={city}
            onChange={onChange}
            required
            placeholder={t('signup.cityPlaceholderInput')}
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 placeholder:text-gray-400 transition-all focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none"
          />
        ) : (
          <select
            id="city"
            name="city"
            value={city}
            onChange={onChange}
            required
            disabled={!state || isLoadingCities}
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-green-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100"
          >
            <option value="">
              {isLoadingCities
                ? t('signup.cityPlaceholderLoading')
                : !state
                  ? t('signup.cityPlaceholderSelectState')
                  : t('signup.cityPlaceholderSelect')}
            </option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}
