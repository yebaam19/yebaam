import type { Route } from 'next'
import type { FeatureFlag } from '@/config/features-flag'

type Destination = {
  id: string
  href: Route
  flag: FeatureFlag
}

export const PROFILE_LINKS = [
  { id: 'professional', href: '/professional-profile', flag: 'PERFIL_PROFESIONAL_ENABLED' },
  { id: 'businesses', href: '/feed/mis-negocios', flag: 'COMIDAS_ENABLED' },
] as const satisfies readonly Destination[]

export const SPACE_LINKS = [
  { id: 'clubs', href: '/clubs', flag: 'CLUBES_ENABLED' },
  { id: 'communities', href: '/comunidades', flag: 'COMUNIDADES_ENABLED' },
  { id: 'families', href: '/familias', flag: 'FAMILIAS_ENABLED' },
  { id: 'blogs', href: '/blogs', flag: 'BLOGS_ENABLED' },
  { id: 'directory', href: '/negocios', flag: 'COMIDAS_ENABLED' },
  { id: 'music', href: '/musica', flag: 'MUSIC_CLUB_ENABLED' },
] as const satisfies readonly Destination[]

export type ProfileLink = (typeof PROFILE_LINKS | typeof SPACE_LINKS)[number]
