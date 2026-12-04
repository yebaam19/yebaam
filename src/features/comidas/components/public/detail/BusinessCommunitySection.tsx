'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState, useTransition } from 'react'
import { Users, UserPlus, X } from 'lucide-react'
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react'

import type { CommunityUserPreview as CommunityUser } from '../../../types'
import type { CommunityPreviews } from '../../../server/engagement.server'
import { retryCommunityPreview } from '../../../actions/engagement.actions'

interface BusinessCommunitySectionProps extends CommunityPreviews {
  businessSlug: string
  businessName: string
  customersCount?: number
  followersCount?: number
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('').slice(0, 2)
}

function UserItem({ user }: { user: CommunityUser }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 text-sm font-medium text-neutral-600">
        {user.avatar_url ? (
          <img src={user.avatar_url} alt={user.name} className="h-full w-full object-cover" decoding="async" loading="lazy" />
        ) : (
          getInitials(user.name)
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-neutral-900">{user.name}</p>
        {user.username && <p className="truncate text-xs text-neutral-500">@{user.username}</p>}
      </div>
    </div>
  )
}

function CommunityCard({
  title,
  subtitle,
  count,
  users: initialUsers,
  businessSlug,
  kind,
  icon: Icon,
  emptyMessage,
}: {
  title: string
  subtitle: string
  count?: number
  users: CommunityUser[] | null
  businessSlug: string
  kind: keyof CommunityPreviews
  icon: React.ComponentType<{ size?: number; className?: string }>
  emptyMessage: string
}) {
  const t = useTranslations('businesses.foodDetail')
  const [recovered, setRecovered] = useState<CommunityUser[] | null>(null)
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const users = initialUsers ?? recovered

  function retry() {
    startTransition(async () => {
      try {
        setRecovered(await retryCommunityPreview(businessSlug, kind))
      } catch {
        setRecovered(null)
      }
    })
  }

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <Icon size={20} className="text-neutral-600" />
        <h3 className="text-lg font-semibold text-neutral-950">{title}</h3>
      </div>
      <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>
      {count !== undefined && <p className="mt-2 text-2xl font-bold text-neutral-900">{count}</p>}

      <div className="mt-4">
        {users === null ? (
          <div>
            <p role="status">{t('peopleError', { title: title.toLowerCase() })}</p>
            <button type="button" onClick={retry} disabled={pending} className="text-sm underline">
              {pending ? t('loading') : t('retry')}
            </button>
          </div>
        ) : users.length > 0 ? (
          <div className="space-y-3">
            {users.slice(0, 5).map((user) => <UserItem key={user.id} user={user} />)}
            {users.length > 5 && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
                className="w-full rounded-2xl border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
              >
                {t('showProfiles', { count: users.length })}
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-neutral-500">{emptyMessage}</p>
        )}
      </div>
      {users && <Modal open={open} onClose={() => setOpen(false)} title={title} users={users} />}
    </div>
  )
}

function Modal({
  open,
  onClose,
  title,
  users,
}: {
  open: boolean
  onClose: () => void
  title: string
  users: CommunityUser[]
}) {
  const t = useTranslations('businesses.foodDetail')
  const closeButton = useRef<HTMLButtonElement>(null)
  return (
    <Dialog open={open} onClose={onClose} initialFocus={closeButton} className="relative z-50">
      <div className="fixed inset-0 bg-neutral-950/50" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
            <DialogTitle as="h2" className="text-lg font-semibold text-neutral-950">{title}</DialogTitle>
            <button
              ref={closeButton}
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100"
              aria-label={t('close')}
            >
              <X size={18} />
            </button>
          </div>
          <div className="max-h-96 space-y-4 overflow-y-auto p-5">
            {users.length > 0 ? (
              users.map((user) => <UserItem key={user.id} user={user} />)
            ) : (
              <p className="text-center text-sm text-neutral-500">{t('noUsers')}</p>
            )}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  )
}

export function BusinessCommunitySection({
  businessSlug,
  businessName,
  customersCount,
  followersCount,
  customers,
  followers,
}: BusinessCommunitySectionProps) {

  const t = useTranslations('businesses.foodDetail')
  return (
    <section className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-neutral-900">{t('comunidad')}</h2>
        <p className="mt-2 text-sm text-neutral-600">{t('communityHint', { name: businessName })}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <CommunityCard
          title={t('customers')}
          subtitle={t('customerHint')}
          count={customersCount}
          users={customers}
          kind="customers" businessSlug={businessSlug}
          icon={Users}
          emptyMessage={t('noCustomers')}
        />
        <CommunityCard
          title={t('followers')}
          subtitle={t('followerHint')}
          count={followersCount}
          users={followers}
          kind="followers" businessSlug={businessSlug}
          icon={UserPlus}
          emptyMessage={t('noFollowers')}
        />
      </div>

    </section>
  )
}
