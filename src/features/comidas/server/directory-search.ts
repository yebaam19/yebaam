import 'server-only'
import { getServerClient } from '@/utils/supabase/server'
import type { Business } from '../types'
import type { DirectoryDetails } from '../lib/directory-details'

export type DirectoryQuery = Record<string, string | string[] | undefined>

export function readDirectoryFilters(params: DirectoryQuery) {
  const value = (key: string) => typeof params[key] === 'string' ? params[key].trim() : ''
  const price = value('maxUsd')
  const maxUsd = /^\d+(\.\d{1,2})?$/.test(price) && Number.isFinite(Number(price)) ? Number(price) : null
  const page = Number(value('page'))
  return { q: value('q'), category: value('category'), city: value('city'), maxUsd,
    openNow: value('openNow') === '1', page: Number.isSafeInteger(page) && page > 0 && page <= 2147483647 ? page : 1 }
}

export async function searchDirectory(filters: ReturnType<typeof readDirectoryFilters>) {
  const client = await getServerClient()
  const { data, error } = await client.rpc('search_business_directory', {
    q: filters.q, category: filters.category, area: filters.city, max_usd: filters.maxUsd,
    open_now: filters.openNow, page_number: filters.page,
  })
  if (error) throw new Error(error.message)
  return { businesses: data.data as (Business & DirectoryDetails)[], categories: data.categories as string[],
    count: typeof data.count === 'number' ? data.count : null }
}
