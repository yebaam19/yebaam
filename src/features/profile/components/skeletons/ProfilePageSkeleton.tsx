import { useTranslations } from 'next-intl'
import { ProfilePostColumns } from '../profile/ProfileLayout'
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
      <div className="mx-auto max-w-5xl px-3 pt-4 sm:px-6 sm:pt-5">
        <ProfilePostColumns sidebar={<UserDetailsSkeleton />}>
          <PostCardSkeleton />
        </ProfilePostColumns>
      </div>
    </div>
  )
}
