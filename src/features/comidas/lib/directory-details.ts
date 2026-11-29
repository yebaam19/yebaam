export interface DirectoryDetails {
  area?: string | null
  time_zone?: string | null
  weekly_hours?: Record<string, { open: string; close: string }> | null
  action_kind?: 'contact' | 'order' | 'reserve'
  action_url?: string | null
}

export function weekDays(locale: string) {
  const format = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  return Array.from({ length: 7 }, (_, i) => ({
    id: String(i + 1), label: format.format(new Date(Date.UTC(2024, 0, i + 1))),
  }))
}
