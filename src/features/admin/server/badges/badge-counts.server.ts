import 'server-only'
import { getServerClient } from '@/utils/supabase/server'

export async function aggregateBadgeCounts(badgeIds: string[]) {
  const counts: Record<string, { grants?: number; requests?: number }> = {}
  if (!badgeIds.length) return counts

  const client = await getServerClient()
  const { data, error } = await client.from('badges')
    .select('id, grants:user_badges!user_badges_badge_id_fkey(count), requests:badge_requests!badge_requests_badge_id_fkey(count)')
    .in('id', badgeIds)
    .is('grants.revoked_at', null)
    .eq('requests.status', 'pending')
  if (error) {
    console.error('[aggregateBadgeCounts]', error)
    return counts
  }
  for (const row of data ?? []) {
    counts[row.id] = { grants: row.grants?.[0]?.count, requests: row.requests?.[0]?.count }
  }
  return counts
}
