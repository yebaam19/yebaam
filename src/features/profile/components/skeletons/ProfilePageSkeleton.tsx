import { useTranslations } from 'next-intl'
import { PostCardSkeleton } from './PostCardSkeleton'
import { ProfileTabsSkeleton } from './ProfileTabsSkeleton'
import { UserDetailsSkeleton } from './UserDetailsSkeleton'
import { UserProfileSkeleton } from './UserProfileSkeleton'

export function ProfilePageSkeleton() {
  const t = useTranslations('common')
  return (
    <div role="status" className="motion-reduce:[&_*]:animate-none">
      <span className="sr-only">{t('loading')}</span>
      <UserProfileSkeleton />
      <ProfileTabsSkeleton />
      <div className="mx-auto grid max-w-5xl gap-5 p-3 sm:p-4 lg:grid-cols-4">
        <div className="min-w-0 lg:col-span-3">
          <PostCardSkeleton />
        </div>
        <div className="hidden lg:block">
          <UserDetailsSkeleton />
        </div>
      </div>
    </div>
  )
}
