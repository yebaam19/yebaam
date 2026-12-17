'use client'

import { useAuth } from '@/features/auth/context/auth-context'
import { useFetch } from '@/lib/hooks/useFetch'
import { supabase } from '@/utils/supabase/client'
import { canViewMusicArchive } from '../access'

export function useMusicArchiveAccess() {
  const { user } = useAuth()
  const { data } = useFetch(['music-archive-access', user?.id], () => canViewMusicArchive(supabase), {
    enabled: Boolean(user),
    staleTime: 60_000,
  })
  return Boolean(user) && data === true
}
