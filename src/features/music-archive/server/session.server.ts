import 'server-only'
import { getServerClient } from '@/utils/supabase/server'
import { canViewMusicArchive } from '../access'

export async function getMusicSession() {
  const client = await getServerClient()
  const { data, error } = await client.auth.getUser()
  if (error || !data.user || data.user.is_anonymous) {
    return { status: 401, error: 'Inicia sesión.' } as const
  }
  if (!(await canViewMusicArchive(client))) {
    return { status: 403, error: 'Acceso restringido.' } as const
  }
  return { status: 200, session: { userId: data.user.id, client } } as const
}

export async function requireSession() {
  const result = await getMusicSession()
  return result.status === 200 ? result.session : null
}
