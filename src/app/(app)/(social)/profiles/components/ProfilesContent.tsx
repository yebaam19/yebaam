'use client'

import { useTranslations } from 'next-intl'
import { EnvelopeIcon } from '@/components/icons/heroicons-shim'
import { isFeatureEnabled } from '@/config/features-flag'
import { useAuth } from '@/features/auth/context/auth-context'
import { useOptionalCurrentUser } from '@/features/auth/context/current-user.context'
import { useMusicArchiveAccess } from '@/features/music-archive/hooks/useMusicArchiveAccess'
import { getUserDisplayName } from '@/lib/user-helpers'
import { PROFILE_LINKS, SPACE_LINKS } from '../config/features.config'
import { PersonalProfile } from './PersonalProfile'
import { ProfileLinks } from './ProfileLinks'

export function ProfilesContent() {
  const t = useTranslations('profiles')
  const { user, isInitialized } = useAuth()
  const currentUser = useOptionalCurrentUser()
  const profile = isInitialized ? user : currentUser
  const canViewMusic = useMusicArchiveAccess()
  const access = !isInitialized ? 'loading' : user?.emailVerified ? 'available' : 'locked'
  const profiles = PROFILE_LINKS.filter(({ flag }) => isFeatureEnabled(flag))
  const spaces = SPACE_LINKS.filter(({ id, flag }) => isFeatureEnabled(flag) && (id !== 'music' || canViewMusic))

  return (
    <div className="@container mx-auto w-full max-w-5xl px-3 py-5 text-neutral-900 sm:px-6 sm:py-8 dark:text-white">
      <h1 className="mb-4 text-2xl font-bold tracking-tight @2xl:mb-6 @2xl:text-3xl">{t('title')}</h1>

      {user && access === 'locked' && (
        <div role="status" className="mb-4 flex items-start gap-3 rounded-xl bg-secondary-50 p-4 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <EnvelopeIcon aria-hidden="true" className="size-5 shrink-0" />
          <div>
            <p className="font-semibold">{t('verify.title')}</p>
            <p className="mt-1">{t('verify.instructions')}</p>
          </div>
        </div>
      )}

      <section aria-label={t('myProfiles')} aria-busy={!isInitialized} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        {profile?.username && (
          <PersonalProfile username={profile.username} name={getUserDisplayName(profile)} avatarUrl={profile.avatarUrl} />
        )}
        <ProfileLinks links={profiles} access={access} />
      </section>

      {spaces.length > 0 && (
        <section id="explora-espacios" aria-labelledby="spaces-title" className="mt-7 scroll-mt-20 @2xl:mt-9">
          <h2 id="spaces-title" className="mb-3 text-lg font-semibold tracking-tight @2xl:mb-4 @2xl:text-xl">
            {t('explore')}
          </h2>
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <ProfileLinks links={spaces} access={access} />
          </div>
        </section>
      )}
    </div>
  )
}
