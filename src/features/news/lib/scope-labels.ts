import type { NewsScope } from '../types'

export const scopeLabels: Record<NewsScope, string> = {
  local: 'Local',
  regional: 'Regional',
  national: 'Nacional',
  international: 'Internacional',
}

export const newsScopes = Object.keys(scopeLabels) as NewsScope[]
