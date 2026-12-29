import Link from 'next/link'
import type { Route } from 'next'
import { useTranslations } from 'next-intl'
import { ChevronRight, Landmark, MessagesSquare, Trophy, Users, Utensils } from 'lucide-react'
import type { ForoCategory, ForoForum, ForoSpace } from '@/features/foro/types'
import { formatRelativeDate } from '@/features/foro/utils/format'
import UserAvatar from './UserAvatar'

interface Props {
  space: ForoSpace
  categories: ForoCategory[]
}

function categoryIcon(name: string) {
  switch (name.trim().toLowerCase()) {
    case 'gastronomía':
    case 'gastronomia':
      return Utensils
    case 'política':
    case 'politica':
      return Landmark
    case 'deportes':
      return Trophy
    case 'sociales':
      return Users
    default:
      return MessagesSquare
  }
}

function ForumRow({ base, forum }: { base: string; forum: ForoForum }) {
  const t = useTranslations('foro.space')
  const href = `${base}/${forum.slug}`
  const { topicCount, postCount, lastPostAt, lastPostAuthor, lastTopicSlug, lastTopicTitle } = forum

  return (
    <li className="group relative flex items-center gap-3 py-4 sm:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
        <div className="min-w-0 flex-1 wrap-anywhere">
          <Link
            href={href as Route}
            className="font-semibold text-neutral-900 after:absolute after:inset-0 group-hover:text-primary-800 focus-visible:after:outline-2 focus-visible:after:outline-primary-700 dark:text-neutral-50 dark:group-hover:text-primary-300"
          >
            {forum.name}
          </Link>
          {forum.description && (
            <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              {forum.description}
            </p>
          )}
          {forum.subforums.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {t('subforumsLabel')}
              {forum.subforums.map((sub) => (
                <Link
                  key={sub.id}
                  href={`${base}/${sub.slug}` as Route}
                  className="relative text-primary-800 hover:underline dark:text-primary-300"
                >
                  {sub.name}
                </Link>
              ))}
            </p>
          )}
          {(topicCount > 0 || postCount > 0) && (
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {topicCount} {t(topicCount === 1 ? 'topicOne' : 'topicOther')}
              {' · '}{postCount} {t(postCount === 1 ? 'messageOne' : 'messageOther')}
            </p>
          )}
        </div>
        {lastPostAt && lastTopicTitle && lastTopicSlug && (
          <div className="flex min-w-0 items-center gap-2 sm:w-2/5">
            {lastPostAuthor && <UserAvatar author={lastPostAuthor} className="size-8 shrink-0" />}
            <div className="min-w-0 text-xs text-neutral-600 dark:text-neutral-400">
              <Link
                href={`${href}/${lastTopicSlug}` as Route}
                className="relative block truncate text-sm font-medium text-neutral-800 hover:underline dark:text-neutral-200"
              >
                {lastTopicTitle}
              </Link>
              <p className="truncate">
                {lastPostAuthor && `${t('byAuthor')} ${lastPostAuthor.displayName} · `}
                {formatRelativeDate(lastPostAt)}
              </p>
            </div>
          </div>
        )}
      </div>
      <ChevronRight aria-hidden size={18} className="pointer-events-none text-neutral-400 group-hover:text-primary-700" />
    </li>
  )
}

export default function SpaceBoard({ space, categories }: Props) {
  const t = useTranslations('foro.space')
  return (
    <div className="divide-y divide-neutral-200 rounded-2xl bg-white px-4 ring-1 ring-neutral-200 sm:px-6 dark:divide-neutral-800 dark:bg-neutral-900 dark:ring-neutral-800">
      {categories.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-600 dark:text-neutral-400">{t('emptyCategories')}</p>
      )}
      {categories.map(({ id, name, forums }) => {
        const Icon = categoryIcon(name)
        const single = forums.length === 1 && forums[0].name.trim().toLowerCase() === name.trim().toLowerCase()
        return (
          <section key={id} className="flex items-start gap-3 sm:gap-4">
            <Icon aria-hidden size={21} className="mt-[18px] shrink-0 text-primary-800 dark:text-primary-300" />
            <div className="min-w-0 flex-1">
              <h2 className={single ? 'sr-only' : 'pt-4 text-sm font-semibold leading-6 wrap-anywhere text-primary-800 dark:text-primary-300'}>
                {name}
              </h2>
              {forums.length === 0 ? (
                <p className="pb-4 text-sm text-neutral-600 dark:text-neutral-400">{t('emptyForums')}</p>
              ) : (
                <ul className={single ? undefined : 'divide-y divide-neutral-100 [&>li:first-child]:pt-1 dark:divide-neutral-800'}>
                  {forums.map((forum) => (
                    <ForumRow key={forum.id} base={`/foro/${space.slug}`} forum={forum} />
                  ))}
                </ul>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
