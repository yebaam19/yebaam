import { useTranslations } from 'next-intl'
import { PostCardSkeleton } from './PostCardSkeleton'
import { ProfileTabsSkeleton } from './ProfileTabsSkeleton'
import { UserProfileSkeleton } from './UserProfileSkeleton'

export function ProfilePageSkeleton() {
  const t = useTranslations('common')
  return (
    <div role="status" className="motion-reduce:[&_*]:animate-none">
      <span className="sr-only">{t('loading')}</span>
      <UserProfileSkeleton>
        <ProfileTabsSkeleton />
        <div className="px-3 pt-4 sm:px-0">
          <PostCardSkeleton />
        </div>
      </UserProfileSkeleton>
    </div>
  )
}
