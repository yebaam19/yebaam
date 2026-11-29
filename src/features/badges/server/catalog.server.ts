import 'server-only'
import { cache } from 'react'
import { getServerClient } from '@/utils/supabase/server'
import { cfImageUrl } from '@/features/badges/server/cf'
import type { CatalogBadge } from '@/features/badges/types/badges.types'

/**
 * Public reads for the `/insignias` catalog. Wrapped in `react.cache()` so the
 * list query is deduped within a single request. We can't use `unstable_cache`
 * because the supabase server client calls `cookies()` for session cookies,
 * which is incompatible with `unstable_cache` per Next.js.
 *
 * RLS on `public.badges` filters out deleted/private rows for all callers.
 */

type Row = {
  id: string
  slug: string
  name: string
  description: string
  icon_cf_image_id: string | null
  category: string
  slot: 'insignia' | 'badge'
  tier: string | null
  requestable: boolean
  evidence_required: boolean
  requirements_md: string
  is_system: boolean
}

async function fetchCatalog(filter: { slot?: string; category?: string; slug?: string }): Promise<CatalogBadge[]> {
  const client = await getServerClient()
  let q = client
    .from('badges')
    .select(
      'id, slug, name, description, icon_cf_image_id, category, slot, tier, requestable, evidence_required, requirements_md, is_system',
    )
    .is('deleted_at', null)
    .eq('visibility', 'public')
    .order('is_system', { ascending: false })
    .order('name', { ascending: true })
  if (filter.slot === 'insignia' || filter.slot === 'badge') q = q.eq('slot', filter.slot)
  if (filter.category) q = q.eq('category', filter.category)
  if (filter.slug !== undefined) q = q.eq('slug', filter.slug)
  const { data, error } = await q
  if (error) {
    console.error('[catalog.fetchCatalog]', error)
    throw new Error('No se pudieron cargar las insignias.')
  }
  const rows = (data ?? []) as Row[]
  const counts = await fetchGrantCounts(rows.map((r) => r.id))
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    iconUrl: cfImageUrl(r.icon_cf_image_id),
    category: r.category,
    slot: r.slot,
    tier: r.tier,
    requestable: Boolean(r.requestable),
    evidenceRequired: Boolean(r.evidence_required),
    requirementsMd: r.requirements_md,
    isSystem: Boolean(r.is_system),
    grantCount: counts[r.id] ?? null,
  }))
}

async function fetchGrantCounts(badgeIds: string[]): Promise<Record<string, number>> {
  if (!badgeIds.length) return {}
  const client = await getServerClient()
  const { data, error } = await client
    .from('badges')
    .select('id, grants:user_badges!user_badges_badge_id_fkey(count)')
    .in('id', badgeIds)
    .is('grants.revoked_at', null)
    .eq('grants.acceptance_status', 'accepted')
    .eq('grants.is_hidden', false)
  if (error) {
    console.error('[catalog.fetchGrantCounts]', error)
    return {}
  }
  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    const count = row.grants?.[0]?.count
    if (typeof count === 'number') counts[row.id] = count
  }
  return counts
}

export const listPublicBadgeCatalog = cache(
  async (filter: { slot?: string; category?: string } = {}) => fetchCatalog(filter),
)

export const getPublicBadgeBySlug = cache(async (slug: string): Promise<CatalogBadge | null> => {
  const rows = await fetchCatalog({ slug })
  return rows[0] ?? null
})

export async function getViewerBadgeStatus(badgeId: string): Promise<
  'holds' | 'pendingGrant' | { requestId: string } | 'none' | 'unavailable' | 'declined' | 'guest'
> {
  const client = await getServerClient()
  const { data: auth, error: authError } = await client.auth.getUser()
  if (!auth?.user) return authError && authError.name !== 'AuthSessionMissingError' ? 'unavailable' : 'guest'
  const userId = auth.user.id

  const [grant, request] = await Promise.all([
    client
      .from('user_badges')
      .select('id, acceptance_status, revoked_at')
      .eq('badge_id', badgeId)
      .eq('user_id', userId)
      .is('revoked_at', null)
      .maybeSingle(),
    client
      .from('badge_requests')
      .select('id')
      .eq('badge_id', badgeId)
      .eq('user_id', userId)
      .eq('status', 'pending')
      .maybeSingle(),
  ])
  if (grant.error || request.error) return 'unavailable'
  if (grant.data) {
    switch (grant.data.acceptance_status) {
      case 'declined': return 'declined'
      case 'accepted': return 'holds'
      case 'pending': return 'pendingGrant'
      default: return 'unavailable'
    }
  }
  if (request.data) return { requestId: request.data.id }
  return 'none'
}
