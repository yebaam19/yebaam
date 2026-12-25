'use client';

import { AcademicCapIcon, BriefcaseIcon } from '@/components/icons/heroicons-shim';
import { FriendButton } from '@/features/friendships/components/FriendButton';
import { useFriendshipsStore } from '@/features/friendships/store/friendships.store';
import defaultCover from '@/images/brand/Background-1.png';
import { getUserDisplayName, getUserInitials } from '@/lib/user-helpers';
import { formatNumber } from '@/lib/utils';
import Avatar from '@/ui/Avatar';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { FriendshipStatus, UserProfile as UserProfileType } from '../../interfaces/profile.interfaces';
import { coverTransformStyle } from '../../utils/coverTransform';
import { AvatarMedallion } from './AvatarMedallion';
import EditProfileButton from './EditProfileButton';
import { InsigniaList, findPioneerInsignia } from './InsigniaList';
import MessageButton from './MessageButton';
import { PendingBadgeBanner } from './PendingBadgeBanner';
import ProfessionalProfileButton from './ProfessionalProfileButton';
import ProfileActionsMenu from './ProfileActionsMenu';
import { ProfileHeaderLayout } from './ProfileLayout';
import ProfileSocialLinks from './ProfileSocialLinks';

interface UserProfileProps {
  user: UserProfileType;
  loggedInUserId: string;
  friendshipInfo?: FriendshipStatus;
  customActions?: React.ReactNode;
  professionalProfileExists?: boolean;
}

function VisitorActions({ userId }: { userId: string }) {
  const isFriends = useFriendshipsStore((state) => state.getFriendshipStatus(userId) === 'friends');

  return (
    <>
      {!isFriends && <FriendButton userId={userId} variant="default" size="md" />}
      <MessageButton userId={userId} className="min-h-10" />
      <ProfileActionsMenu userId={userId} isFriends={isFriends} />
    </>
  );
}

export default function UserProfile({
  user,
  loggedInUserId,
  friendshipInfo,
  customActions,
  professionalProfileExists = false,
}: UserProfileProps) {
  const t = useTranslations('profile');
  const isOwner = user.userId === loggedInUserId;
  const name = getUserDisplayName(user);
  const cover = user.coverPhotoUrl || user.coverUrl;
  const workplace = user.workPlace?.trim();
  const school = user.studyPlace?.trim();

  return (
    <header>
      {isOwner && <PendingBadgeBanner pending={user.pendingBadges ?? []} />}
      <ProfileHeaderLayout
        owner={isOwner}
        cover={
          <Image
            src={cover || defaultCover}
            alt={cover ? t('dialogs.editProfile.coverLabel') : ''}
            fill
            className="object-cover"
            style={cover ? coverTransformStyle({
              offsetX: user.coverOffsetX ?? 50,
              offsetY: user.coverOffsetY ?? 50,
              zoom: user.coverZoom ?? 100,
            }) : undefined}
            sizes="(max-width: 1024px) 100vw, 976px"
            unoptimized={Boolean(cover)}
            priority
          />
        }
        avatar={
          <>
            <Avatar src={user.avatarUrl} alt={name} initials={getUserInitials(name)} className="size-full" />
            <AvatarMedallion badge={findPioneerInsignia(user.insignias)} />
          </>
        }
        identity={
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="min-w-0 text-2xl leading-tight font-bold tracking-tight wrap-anywhere text-gray-950 @min-[40rem]:text-3xl dark:text-white">
                {name}
              </h1>
              <InsigniaList items={user.insignias ?? []} />
            </div>
            <p className="mt-0.5 text-sm wrap-anywhere text-gray-600 dark:text-neutral-400">@{user.username}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 tabular-nums dark:text-neutral-300">
              {user._count && (
                <>
                  <Link href={`/${user.username}`} prefetch={false} className="hover:underline">
                    <strong className="font-semibold text-gray-950 dark:text-white">{formatNumber(user._count.posts)}</strong>{' '}
                    {t('header.publicaciones')}
                  </Link>
                  <span>
                    <strong className="font-semibold text-gray-950 dark:text-white">{formatNumber(user._count.followers)}</strong>{' '}
                    {t('header.seguidores')}
                  </span>
                </>
              )}
              {friendshipInfo && (
                <Link href={`/${user.username}?tab=amigos`} prefetch={false} className="hover:underline">
                  <strong className="font-semibold text-gray-950 dark:text-white">{formatNumber(friendshipInfo.friendCount)}</strong>{' '}
                  {t('header.amigos')}
                </Link>
              )}
            </div>
            {(workplace || school) && (
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700 dark:text-neutral-300">
                {workplace && (
                  <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
                    <BriefcaseIcon className="size-4 shrink-0" aria-hidden />
                    {workplace}
                  </span>
                )}
                {school && (
                  <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
                    <AcademicCapIcon className="size-4 shrink-0" aria-hidden />
                    {school}
                  </span>
                )}
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 empty:hidden">
              {!customActions && (
                <ProfessionalProfileButton
                  username={user.username}
                  isOwnProfile={isOwner}
                  hasProfessionalProfile={professionalProfileExists}
                />
              )}
              <ProfileSocialLinks
                websiteUrl={user.websiteUrl}
                facebookUrl={user.facebookUrl}
                instagramUrl={user.instagramUrl}
                twitterUrl={user.twitterUrl}
                linkedinUrl={user.linkedinUrl}
                githubUrl={user.githubUrl}
              />
            </div>
          </>
        }
        actions={customActions ?? (isOwner
          ? <EditProfileButton user={user} />
          : <VisitorActions userId={user.userId} />)}
      />
    </header>
  );
}
