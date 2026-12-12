import { useTranslations } from 'next-intl'
import { Skeleton } from '@/components/skeletons/Skeleton'

export function ProfilePanelSkeleton({ grid = false }: { grid?: boolean }) {
  const t = useTranslations('common')
  return (
    <div role="status" className="rounded-2xl bg-white p-4 shadow-sm dark:bg-gray-800 motion-reduce:[&_*]:animate-none">
      <span className="sr-only">{t('loading')}</span>
      {grid ? (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-3/5" />
                <Skeleton className="h-3 w-2/5" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
