import { Skeleton } from '@/components/skeletons/Skeleton'

export function ProfileTabsSkeleton() {
  return (
    <div className="border-b border-gray-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mx-auto flex h-12 max-w-5xl items-center gap-6 overflow-hidden px-4 sm:gap-8 sm:px-6">
        {['w-24', 'w-16', 'w-16', 'w-16', 'w-20', 'w-12', 'w-14'].map((width, index) => (
          <Skeleton key={index} className={`h-4 shrink-0 ${width}`} />
        ))}
      </div>
    </div>
  )
}
