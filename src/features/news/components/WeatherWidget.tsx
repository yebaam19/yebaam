'use client'

import { useState, type FormEvent } from 'react'
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { CloudSun, LoaderCircle, Search } from 'lucide-react'

interface Weather {
  city: string
  country: string
  current: { temperature_2m: number; wind_speed_10m: number }
  daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[] }
}

const weekday = new Intl.DateTimeFormat('es-CO', { weekday: 'short' })

export function WeatherWidget({ cityName = '' }: { cityName?: string }) {
  const [city, setCity] = useState(cityName)
  const [weather, setWeather] = useState<Weather | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function loadWeather(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!city.trim() || loading) return
    setLoading(true)
    setError('')
    setWeather(null)
    try {
      const response = await fetch(`/api/news/weather?city=${encodeURIComponent(city.trim())}`)
      if (response.status === 404) {
        setError('No encontramos esa ciudad. Revisa el nombre.')
      } else if (response.ok) {
        setWeather(await response.json())
      } else {
        setError('No se pudo consultar el clima. Inténtalo de nuevo.')
      }
    } catch {
      setError('Comprueba tu conexión e inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Popover>
      <PopoverButton className="inline-flex min-h-11 min-w-10 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium hover:text-primary-800 focus-visible:outline-primary-800 dark:hover:text-primary-300 dark:focus-visible:outline-primary-300">
        <CloudSun size={20} aria-hidden className="text-secondary-700 dark:text-secondary-400" />
        <span className="sr-only @xl:not-sr-only">Clima</span>
      </PopoverButton>
      <PopoverPanel anchor="bottom end" focus
        className="z-50 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl bg-white p-5 text-sm shadow-lg [--anchor-gap:6px] [--anchor-padding:16px] dark:bg-neutral-800">
        <form onSubmit={loadWeather}>
          <label htmlFor="weather-city" className="font-semibold">Clima por ciudad</label>
          <div className="mt-3 flex gap-2">
            <input id="weather-city" required maxLength={80} placeholder="Nombre de la ciudad" value={city}
              onChange={event => setCity(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-neutral-300 px-3 text-base caret-primary-800 placeholder:text-neutral-500 focus:outline-primary-800 dark:border-neutral-600 dark:bg-neutral-900 dark:placeholder:text-neutral-400 dark:focus:outline-primary-300" />
            <button disabled={loading || !city.trim()} aria-label={loading ? 'Consultando el clima' : 'Consultar clima'}
              className="grid size-11 cursor-pointer place-items-center rounded-full bg-primary-800 text-white hover:bg-primary-900 disabled:cursor-default disabled:bg-neutral-200 disabled:text-neutral-600 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-300">
              {loading ? <LoaderCircle size={18} className="motion-safe:animate-spin" /> : <Search size={18} />}
            </button>
          </div>
        </form>
        <div aria-live="polite">
          {error && <p className="mt-3 text-rose-700 dark:text-rose-300">{error}</p>}
          {weather && (
            <div className="mt-4 tabular-nums">
              <p className="text-xl font-semibold">{Math.round(weather.current.temperature_2m)} °C · {weather.city}</p>
              <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                {weather.country && weather.country + ' · '}Viento de {Math.round(weather.current.wind_speed_10m)} km/h
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-center text-xs">
                {weather.daily.time.map((day, index) => (
                  <div key={day}>
                    <p className="capitalize">{weekday.format(new Date(day + 'T12:00:00'))}</p>
                    <p className="mt-1 font-semibold">
                      {Math.round(weather.daily.temperature_2m_max[index])}° / {Math.round(weather.daily.temperature_2m_min[index])}°
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </PopoverPanel>
    </Popover>
  )
}
