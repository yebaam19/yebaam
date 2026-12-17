import 'server-only'
import { getServerClient } from '@/utils/supabase/server'

export async function requireSession() {
  const client = await getServerClient()
  const { data, error } = await client.auth.getUser()
  if (error || !data.user || data.user.is_anonymous) return null
  return { userId: data.user.id, client }
}
