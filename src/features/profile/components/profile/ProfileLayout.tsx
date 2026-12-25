import type { ReactNode } from 'react'

interface HeaderProps {
  cover: ReactNode
  avatar: ReactNode
  identity: ReactNode
  actions: ReactNode
  owner?: boolean
}

export function ProfileHeaderLayout({ cover, avatar, identity, actions, owner }: HeaderProps) {
  return (
    <div className="bg-white dark:bg-neutral-900">
      <div className="@container mx-auto max-w-5xl sm:px-6">
        <div className="relative aspect-[16/5] min-h-36 w-full overflow-hidden bg-green-50 sm:rounded-b-2xl dark:bg-green-950">
          {cover}
        </div>
        <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 px-4 pb-4 @min-[40rem]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[40rem]:gap-x-5 @min-[40rem]:px-5 @min-[40rem]:pb-5">
          <div className="relative -mt-12 size-28 rounded-full bg-white p-1 @min-[40rem]:-mt-16 @min-[40rem]:size-36 dark:bg-neutral-900">
            {avatar}
          </div>
          <div className="col-span-full min-w-0 @min-[40rem]:col-span-1 @min-[40rem]:pt-4">
            {identity}
          </div>
          <div className={owner
            ? 'col-start-2 row-start-1 flex min-w-0 justify-end pt-3 @min-[40rem]:col-start-3 @min-[40rem]:pt-5'
            : 'col-span-full flex flex-wrap items-center gap-2 @min-[40rem]:col-span-1 @min-[40rem]:max-w-72 @min-[40rem]:justify-end @min-[40rem]:pt-5'
          }>
            {actions}
          </div>
        </div>
      </div>
    </div>
  )
}

export function ProfilePostColumns({ children, sidebar }: { children: ReactNode, sidebar: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 @min-[52rem]:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="mx-auto w-full min-w-0 max-w-3xl space-y-4">{children}</div>
        <div className="mx-auto w-full min-w-0 max-w-3xl">{sidebar}</div>
      </div>
    </div>
  )
}
