import type { getServerClient } from '@/utils/supabase/server'
import { MUSIC_CLUB_ENABLED } from './config'

export async function canViewMusicArchive(client: Awaited<ReturnType<typeof getServerClient>>) {
  if (!MUSIC_CLUB_ENABLED) return false
  const { data, error } = await client.rpc('can_view_music_archive')
  return !error && data === true
}
