import { Skeleton } from '@/components/skeletons/Skeleton'
import type { ReactNode } from 'react'
import { ProfileHeaderLayout } from '../profile/ProfileLayout'
import { UserDetailsSkeleton } from './UserDetailsSkeleton'

export function UserProfileSkeleton({ children }: { children?: ReactNode }) {
  return (
    <ProfileHeaderLayout
      cover={<Skeleton className="size-full" />}
      avatar={<Skeleton className="size-full rounded-full" />}
      identity={
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="h-5 w-40 max-w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      }
      actions={<Skeleton className="h-11 w-full rounded-xl" />}
      details={<Skeleton className="mt-4 h-20 w-full" />}
      sidebar={children && <UserDetailsSkeleton />}
    >
      {children}
    </ProfileHeaderLayout>
  )
}
