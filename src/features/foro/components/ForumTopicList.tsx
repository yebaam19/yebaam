import Link from 'next/link'
import type { Route } from 'next'
import { getTranslations } from 'next-intl/server'
import { LockClosedIcon, ArrowRightIcon } from '@/components/icons/heroicons-shim'
import type { ForoTopic } from '@/features/foro/types'
import { formatRelativeDate } from '@/features/foro/utils/format'
import { Pin } from 'lucide-react'
import UserAvatar from './UserAvatar'

interface Props {
  spaceSlug: string
  forumSlug: string
  stickies: ForoTopic[]
  topics: ForoTopic[]
}

type RowStrings = {
  pinned: string
  lockedAriaLabel: string
  lockedTitle: string
  byAuthor: string
  shortReplies: string
  shortViews: string
  goToLastPost: string
}

function TopicRow({
  topic,
  spaceSlug,
  forumSlug,
  strings,
}: {
  topic: ForoTopic
  spaceSlug: string
  forumSlug: string
  strings: RowStrings
}) {
  const replies = Math.max(topic.postCount - 1, 0)
  const href = `/foro/${spaceSlug}/${forumSlug}/${topic.slug}` as Route
  const lastPostHref = topic.lastPostId
    ? (`${href}?p=${topic.lastPostId}#p${topic.lastPostId}` as Route)
    : href

  return (
    <li className="grid grid-cols-12 items-start gap-3 px-4 py-4 transition-colors hover:bg-primary-50/40 sm:items-center sm:gap-4 dark:hover:bg-primary-900/10">
      <div className="col-span-12 flex items-start gap-3 sm:col-span-7">
        <UserAvatar author={topic.author} className="h-9 w-9 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {topic.isPinned && <Pin size={15} aria-label={strings.pinned} className="text-primary-800 dark:text-primary-300" />}
            {topic.isLocked && (
              <span
                aria-label={strings.lockedAriaLabel}
                title={strings.lockedTitle}
                className="inline-flex h-5 items-center text-neutral-400"
              >
                <LockClosedIcon className="h-3.5 w-3.5" />
              </span>
            )}
            <Link
              href={href}
              className="min-w-0 wrap-anywhere text-base font-semibold text-neutral-900 hover:text-primary-700 dark:text-neutral-100 dark:hover:text-primary-400"
            >
              {topic.title}
            </Link>
          </div>
          <div className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
            {strings.byAuthor}{' '}
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              {topic.author.displayName}
            </span>{' '}
            · {formatRelativeDate(topic.createdAt)}
          </div>
        </div>
      </div>
      <div className="col-span-12 flex flex-wrap gap-x-4 gap-y-1 pl-12 text-xs text-neutral-600 sm:col-span-2 sm:flex-col sm:pl-0 dark:text-neutral-400">
        <span>{replies} {strings.shortReplies}</span>
        <span>{topic.viewCount} {strings.shortViews}</span>
      </div>
      {topic.lastPostAt && (
        <div className="col-span-12 flex items-start gap-2 pl-12 sm:col-span-3 sm:justify-end sm:pl-0 sm:text-right">
          {topic.lastPostAuthor && (
            <UserAvatar
              author={topic.lastPostAuthor}
              className="hidden h-7 w-7 shrink-0 sm:block"
            />
          )}
          <div className="min-w-0 text-xs text-neutral-500 dark:text-neutral-400">
            {topic.lastPostAuthor && (
              <div className="truncate font-medium text-neutral-700 dark:text-neutral-300">
                {topic.lastPostAuthor.displayName}
              </div>
            )}
            <div>{formatRelativeDate(topic.lastPostAt)}</div>
          </div>
          <Link
            href={lastPostHref}
            aria-label={strings.goToLastPost}
            title={strings.goToLastPost}
            className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-primary-600 hover:bg-primary-100 hover:text-primary-800 dark:text-primary-400 dark:hover:bg-primary-900/40"
          >
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      )}
    </li>
  )
}

export default async function ForumTopicList({ spaceSlug, forumSlug, stickies, topics }: Props) {
  const t = await getTranslations('foro')
  const strings: RowStrings = {
    pinned: t('forum.list.pinned'),
    lockedAriaLabel: t('forum.list.lockedAriaLabel'),
    lockedTitle: t('forum.list.lockedTitle'),
    byAuthor: t('forum.list.byAuthor'),
    shortReplies: t('forum.list.shortReplies'),
    shortViews: t('forum.list.shortViews'),
    goToLastPost: t('forum.list.goToLastPost'),
  }

  if (stickies.length === 0 && topics.length === 0) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white px-5 py-10 text-center text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900">
        {t('forum.emptyTopics')}
      </div>
    )
  }

  return (
    <ul className="divide-y divide-neutral-200 overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200 dark:divide-neutral-800 dark:bg-neutral-900 dark:ring-neutral-800">
      {[...stickies, ...topics].map((topic) => (
        <TopicRow key={topic.id} topic={topic} spaceSlug={spaceSlug} forumSlug={forumSlug} strings={strings} />
      ))}
    </ul>
  )
}
