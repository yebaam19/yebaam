import { Skeleton } from '@/components/skeletons/Skeleton'
import { ProfileHeaderLayout } from '../profile/ProfileLayout'

export function UserProfileSkeleton() {
  return (
    <ProfileHeaderLayout
      owner
      cover={<Skeleton className="size-full" />}
      avatar={<Skeleton className="size-full rounded-full" />}
      identity={
        <div className="space-y-3">
          <Skeleton className="h-7 w-64 max-w-full" />
          <Skeleton className="h-4 w-36 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-5 w-44 max-w-full" />
        </div>
      }
      actions={<Skeleton className="h-10 w-32 max-w-full rounded-lg" />}
    />
  )
}
