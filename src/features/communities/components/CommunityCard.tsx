'use client';

import { primaryActionColors } from '@/ui/primary-action-styles'
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Community } from '../types/community.types';
import { withImageVariant } from '@/lib/media/urls';
import { formatMembersCount, getCategoryLabel } from '../utils/communityHelpers';
import {
  UserGroupIcon, CheckBadgeIcon, LockClosedIcon, ArrowTrendingUpIcon, DocumentTextIcon,
} from '@/components/icons/heroicons-shim';

interface CommunityCardProps {
  community: Community;
  onJoinClick?: (community: Community) => void;
  isLoading?: boolean;
}

export function CommunityCard({ community, onJoinClick, isLoading = false }: CommunityCardProps) {
  const t = useTranslations('communities');

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white transition-colors hover:border-primary-300 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:border-primary-700">
      <Link href={`/comunidades/${community.slug}`} className="block flex-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-800">
        {community.coverImageUrl ? (
          <div className="relative h-28 bg-neutral-100 dark:bg-neutral-800">
            <Image src={community.coverImageUrl} alt="" fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover" unoptimized />
          </div>
        ) : (
          <div aria-hidden className="flex h-28 items-center justify-center bg-primary-900 text-4xl font-bold text-primary-200">
            {community.name.charAt(0)}
          </div>
        )}
        <div className="px-4 pb-4">
          <div className={`relative mb-3 flex flex-wrap items-end gap-2 ${community.profileImageUrl ? '-mt-6' : 'pt-4'}`}>
            {community.profileImageUrl && (
              <div className="relative size-12 overflow-hidden rounded-full bg-white ring-2 ring-white dark:ring-neutral-900">
                <Image src={withImageVariant(community.profileImageUrl, 'thumbnail')} alt="" fill sizes="48px" className="object-cover" unoptimized />
              </div>
            )}
            <span className="text-xs font-medium text-primary-800 dark:text-primary-300">{getCategoryLabel(community.category)}</span>
            {community.privacy !== 'PUBLIC' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                <LockClosedIcon className="size-3" aria-hidden="true" />
                {community.privacy === 'PRIVATE' ? t('card.privacyPrivate') : t('card.privacySecret')}
              </span>
            )}
          </div>

          <h3 className="flex min-w-0 items-center gap-1.5 text-base font-semibold leading-snug text-neutral-900 group-hover:text-primary-800 dark:text-white dark:group-hover:text-primary-300">
            <span className="line-clamp-2 wrap-anywhere">{community.name}</span>
            {community.isVerified && <CheckBadgeIcon className="size-4 shrink-0 text-primary-800 dark:text-primary-300" aria-label={t('card.verified')} />}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-5 text-neutral-600 dark:text-neutral-300">
            {community.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-300">
            <span className="inline-flex items-center gap-1">
              <UserGroupIcon className="size-4" aria-hidden="true" />
              <strong className="text-neutral-900 dark:text-white">{formatMembersCount(community.stats.membersCount)}</strong>
              {t(community.stats.membersCount === 1 ? 'card.oneMember' : 'card.members')}
            </span>
            {community.stats.postsCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <DocumentTextIcon className="size-4" aria-hidden="true" />
                <strong className="text-neutral-900 dark:text-white">{community.stats.postsCount}</strong>
                {t(community.stats.postsCount === 1 ? 'card.onePost' : 'card.posts')}
              </span>
            )}
            {community.stats.growthRate > 0 && (
              <span className="inline-flex items-center gap-1 text-primary-800 dark:text-primary-300">
                <ArrowTrendingUpIcon className="size-4" aria-hidden="true" />
                +{community.stats.growthRate.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      </Link>

      {(community.isMember || onJoinClick) && (
        <div className="px-4 pb-4">
          {community.isMember ? (
            <span className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-neutral-100 px-3 text-sm font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
              {t('card.member')}
            </span>
          ) : (
            <button type="button" onClick={() => onJoinClick?.(community)} disabled={isLoading}
              className={`${primaryActionColors} inline-flex min-h-10 w-full items-center justify-center rounded-lg px-3 text-sm font-semibold`}>
              {isLoading ? t('card.processing') : community.requireApproval ? t('card.requestAccess') : t('card.join')}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
