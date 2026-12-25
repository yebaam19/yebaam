import type { ReactNode } from 'react'

interface HeaderProps {
  cover: ReactNode
  coverAction?: ReactNode
  avatar: ReactNode
  identity: ReactNode
  actions: ReactNode
  details?: ReactNode
  sidebar?: ReactNode
  children?: ReactNode
}

export function ProfileHeaderLayout({
  cover, coverAction, avatar, identity, actions, details, sidebar, children,
}: HeaderProps) {
  return (
    <div className="@container/profile mx-auto max-w-[1184px] pb-10 sm:px-5 sm:pt-5">
      <div className="relative isolate aspect-[16/5] min-h-36 w-full overflow-hidden bg-green-50 sm:rounded-t-2xl dark:bg-green-950">
        {cover}
        {coverAction && (
          <div className="absolute right-3 bottom-3 sm:right-5 sm:bottom-5">{coverAction}</div>
        )}
      </div>
      <div className={children
        ? 'grid grid-cols-1 gap-x-6 @min-[56rem]/profile:grid-cols-[21rem_minmax(0,1fr)] @min-[56rem]/profile:grid-rows-[auto_1fr]'
        : 'mx-auto max-w-2xl'
      }>
        <header className="relative grid min-w-0 content-start justify-items-center rounded-b-2xl border-x border-b border-gray-200 bg-white px-4 pb-5 text-center sm:px-6 sm:pb-6 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="relative -mt-14 size-28 rounded-full bg-white p-1 sm:-mt-20 sm:size-36 sm:p-[5px] dark:bg-neutral-900">
            {avatar}
          </div>
          <div className="mt-3 w-full min-w-0">{identity}</div>
          <div className="mt-4 flex w-full max-w-sm flex-wrap items-center justify-center gap-2">
            {actions}
          </div>
          {details}
        </header>
        {children && (
          <div className="min-w-0 pt-3 sm:pt-4 @min-[56rem]/profile:col-start-2 @min-[56rem]/profile:row-span-2 @min-[56rem]/profile:row-start-1 @min-[56rem]/profile:pt-0">
            {children}
          </div>
        )}
        {sidebar && (
          <div className="min-w-0 px-3 pt-4 sm:px-0 @min-[56rem]/profile:col-start-1 @min-[56rem]/profile:row-start-2">
            {sidebar}
          </div>
        )}
      </div>
    </div>
  )
}
