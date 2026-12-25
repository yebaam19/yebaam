import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronRightIcon, LockClosedIcon } from '@/components/icons/heroicons-shim'
import type { ProfileLink } from '../config/features.config'
import { SpaceIcon } from './SpaceIcon'

interface ProfileLinksProps {
  links: readonly ProfileLink[]
  access: 'available' | 'locked' | 'loading'
}

export function ProfileLinks({ links, access }: ProfileLinksProps) {
  const t = useTranslations('profiles')
  if (!links.length) return null

  return (
    <ul className="grid border-neutral-200 not-first:border-t @xl:grid-cols-2 dark:border-neutral-800">
      {links.map(({ id, href }) => {
        const content = (
          <>
            <SpaceIcon id={id} />
            <span className="min-w-0 grow">
              <span id={`profile-${id}`} className="block text-base font-semibold text-balance">{t(`links.${id}.title`)}</span>
              <span id={`profile-${id}-description`} className="mt-0.5 block text-sm leading-5 text-pretty text-neutral-600 dark:text-neutral-400">
                {t(`links.${id}.description`)}
              </span>
            </span>
          </>
        )

        return (
          <li
            key={id}
            className="border-neutral-200 not-first:border-t @xl:even:border-s @xl:odd:last:col-span-2 @xl:nth-2:border-t-0 dark:border-neutral-800"
          >
            {access === 'available' ? (
              <Link
                href={href}
                prefetch={false}
                aria-labelledby={`profile-${id}`}
                aria-describedby={`profile-${id}-description`}
                className="group flex h-full items-center gap-3 p-4 hover:bg-primary-50 focus-visible:bg-primary-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-800 @2xl:gap-4 @2xl:p-6 dark:hover:bg-neutral-800 dark:focus-visible:bg-neutral-800 dark:focus-visible:outline-primary-300"
              >
                {content}
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-neutral-500 group-hover:text-primary-800 dark:text-neutral-400 dark:group-hover:text-primary-300" />
              </Link>
            ) : (
              <div className="flex h-full items-center gap-3 p-4 @2xl:gap-4 @2xl:p-6">
                {content}
                {access === 'locked' && <LockClosedIcon aria-hidden="true" className="size-5 shrink-0 text-neutral-500 dark:text-neutral-400" />}
                {access === 'loading' && <span aria-hidden="true" className="size-5 shrink-0" />}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
