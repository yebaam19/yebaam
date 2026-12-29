import { notFound, redirect } from 'next/navigation'
import type { Route } from 'next'
import { getTranslations } from 'next-intl/server'
import { getCachedAuthUser } from '@/features/auth/actions/auth.actions'
import {
  getForumByslugInSpace,
  getSpaceBySlug,
  getSpaceOwnerBackLink,
} from '../../../server/foro.server'
import NewTopicForm from '@/features/foro/components/NewTopicForm'
import ForoHeader from '@/features/foro/components/ForoHeader'

interface PageProps {
  params: Promise<{ spaceSlug: string; forumSlug: string }>
}

export default async function NewTopicPage({ params }: PageProps) {
  const { spaceSlug, forumSlug } = await params
  const t = await getTranslations('foro')
  const space = await getSpaceBySlug(spaceSlug)
  if (!space) notFound()
  const forum = await getForumByslugInSpace(space.id, forumSlug)
  if (!forum) notFound()
  if (!(await getCachedAuthUser())) {
    redirect(`/login?redirect=${encodeURIComponent(`/foro/${space.slug}/${forum.slug}/nuevo-tema`)}` as Route)
  }
  const ownerBack = await getSpaceOwnerBackLink(space)

  return (
    <div className="container mx-auto max-w-3xl space-y-4 px-4 py-4 sm:py-6">
      <ForoHeader
        title={t('newTopic.title')}
        subtitle={t('newTopic.subtitle', { forumName: forum.name })}
        crumbs={[
          ...(ownerBack ? [{ href: ownerBack.href, label: `← ${space.ownerType === 'city' ? t('space.viewCity') : ownerBack.label}` }] : []),
          { href: '/foro', label: t('crumbs.foros') },
          { href: `/foro/${space.slug}`, label: space.name },
          { href: `/foro/${space.slug}/${forum.slug}`, label: forum.name },
        ]}
      />
      <NewTopicForm
        spaceSlug={space.slug}
        forumId={forum.id}
        forumSlug={forum.slug}
        forumName={forum.name}
      />
    </div>
  )
}
