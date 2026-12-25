'use client'

import { PencilSquareIcon } from '@/components/icons/heroicons-shim'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { UserProfile } from '../../interfaces/profile.interfaces'

const editors = {
  general: dynamic(() => import('../dialogs/EditProfileDialog')),
  interests: dynamic(() => import('../dialogs/InterestsDialog')),
  contact: dynamic(() => import('../dialogs/EditContactDialog')),
  'work-education': dynamic(() => import('../dialogs/EditWorkEducationDialog')),
}

function isEditTab(tab: string | null): tab is keyof typeof editors {
  return tab !== null && Object.hasOwn(editors, tab)
}

export default function EditProfileButton({ user }: { user: UserProfile }) {
  const t = useTranslations('profile.actions')
  const params = useSearchParams()
  const [opened, setOpened] = useState(false)
  const fromLink = params.get('edit') === 'profile'
  const tab = fromLink ? params.get('tab') : null
  const Editor = editors[isEditTab(tab) ? tab : 'general']

  function handleOpenChange(open: boolean) {
    setOpened(open)
    if (open || !fromLink) return
    const url = new URL(window.location.href)
    url.searchParams.delete('edit')
    if (isEditTab(tab)) url.searchParams.delete('tab')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpened(true)}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 dark:bg-green-600 dark:hover:bg-green-700"
      >
        <PencilSquareIcon className="size-4 shrink-0" aria-hidden />
        {t('editProfile')}
      </button>
      {(opened || fromLink) && <Editor user={user} open onOpenChange={handleOpenChange} />}
    </>
  )
}
