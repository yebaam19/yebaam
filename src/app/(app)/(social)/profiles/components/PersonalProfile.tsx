import type { Route } from 'next'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { PencilIcon } from '@/components/icons/heroicons-shim'
import { getUserInitials } from '@/lib/user-helpers'
import Avatar from '@/ui/Avatar'

interface PersonalProfileProps {
  username: string
  name: string
  avatarUrl?: string | null
}

export function PersonalProfile({ username, name, avatarUrl }: PersonalProfileProps) {
  const t = useTranslations('profiles')
  const href = `/${encodeURIComponent(username)}` as Route

  return (
    <div className="flex items-center justify-between gap-3 p-4 @2xl:gap-6 @2xl:p-6">
      <Link
        href={href}
        prefetch={false}
        aria-label={t('viewProfile', { name })}
        className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary-800 @2xl:gap-4 dark:focus-visible:outline-primary-300"
      >
        <Avatar
          src={avatarUrl}
          initials={getUserInitials(name)}
          className="size-13 shrink-0 text-primary-900 @2xl:size-16 dark:text-primary-100"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold group-hover:underline @2xl:text-xl">{name}</p>
          <p dir="auto" className="truncate text-sm text-neutral-600 dark:text-neutral-400">@{username}</p>
        </div>
      </Link>
      <Link
        href={`${href}?edit=profile&tab=general` as Route}
        prefetch={false}
        aria-label={t('editProfile')}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-800 px-3 text-sm font-medium whitespace-nowrap text-white hover:bg-primary-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800 @sm:px-4 dark:focus-visible:outline-primary-300"
      >
        <PencilIcon aria-hidden="true" className="size-4" />
        <span className="hidden @sm:inline">{t('editProfile')}</span>
        <span className="@sm:hidden">{t('edit')}</span>
      </Link>
    </div>
  )
}
