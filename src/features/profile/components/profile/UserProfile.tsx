'use client';

import { AcademicCapIcon, BriefcaseIcon, LinkIcon } from '@/components/icons/heroicons-shim';
import { FriendButton } from '@/features/friendships/components/FriendButton';
import { useFriendshipsStore } from '@/features/friendships/store/friendships.store';
import defaultCover from '@/images/brand/Background-1.png';
import { copyToClipboard } from '@/lib/clipboard';
import { getUserDisplayName, getUserInitials } from '@/lib/user-helpers';
import { formatNumber } from '@/lib/utils';
import Avatar from '@/ui/Avatar';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { FriendshipStatus, UserProfile as UserProfileType } from '../../interfaces/profile.interfaces';
import { coverTransformStyle } from '../../utils/coverTransform';
import { AvatarMedallion } from './AvatarMedallion';
import EditProfileButton, { EditCoverButton } from './EditProfileButton';
import { InsigniaList, findPioneerInsignia } from './InsigniaList';
import MessageButton from './MessageButton';
import { PendingBadgeBanner } from './PendingBadgeBanner';
import ProfessionalProfileButton from './ProfessionalProfileButton';
import ProfileActionsMenu from './ProfileActionsMenu';
import { ProfileHeaderLayout } from './ProfileLayout';
import { ProfilePicture } from './ProfilePhotoGallery';
import ProfileSocialLinks from './ProfileSocialLinks';

interface UserProfileProps {
  user: UserProfileType;
  loggedInUserId: string;
  friendshipInfo?: FriendshipStatus;
  customActions?: React.ReactNode;
  professionalProfileExists?: boolean;
  sidebar?: React.ReactNode;
  children?: React.ReactNode;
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

function CopyProfileLink({ username }: { username: string }) {
  const t = useTranslations('nav');

  async function copy() {
    const url = new URL('/' + encodeURIComponent(username), window.location.origin);
    if (await copyToClipboard(url.href)) toast.success(t('linkCopiedToast'));
    else toast.error(t('linkCopyError'));
  }

  return (
    <button
      type="button"
      aria-label={t('copyLink')}
      title={t('copyLink')}
      onClick={copy}
      className="grid size-11 shrink-0 place-items-center rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
    >
      <LinkIcon className="size-5" aria-hidden />
    </button>
  );
}

function ProfileStats({ user, friendshipInfo }: Pick<UserProfileProps, 'user' | 'friendshipInfo'>) {
  const t = useTranslations('profile.header');
  if (!user._count && !friendshipInfo) return null;
  const value = 'block text-xl leading-7 font-semibold text-gray-950 dark:text-white';
  return (
    <div className="mx-auto mt-4 flex max-w-xs items-center justify-evenly divide-x divide-gray-200 text-xs text-gray-600 tabular-nums dark:divide-neutral-700 dark:text-neutral-300">
      {user._count && (
        <>
          <Link href={`/${user.username}`} prefetch={false} className="flex-1 px-1 hover:underline">
            <strong className={value}>{formatNumber(user._count.posts)}</strong>
            {t('publicaciones')}
          </Link>
          <span className="flex-1 px-1">
            <strong className={value}>{formatNumber(user._count.followers)}</strong>
            {t('seguidores')}
          </span>
        </>
      )}
      {friendshipInfo && (
        <Link href={`/${user.username}?tab=amigos`} prefetch={false} className="flex-1 px-1 hover:underline">
          <strong className={value}>{formatNumber(friendshipInfo.friendCount)}</strong>
          {t('amigos')}
        </Link>
      )}
    </div>
  );
}

export default function UserProfile({
  user, loggedInUserId, friendshipInfo, customActions, professionalProfileExists = false, children, sidebar,
}: UserProfileProps) {
  const t = useTranslations('profile');
  const isOwner = user.userId === loggedInUserId;
  const name = getUserDisplayName(user);
  const cover = user.coverPhotoUrl || user.coverUrl;
  const workplace = user.workPlace?.trim();
  const school = user.studyPlace?.trim();

  return (
    <>
      {isOwner && <PendingBadgeBanner pending={user.pendingBadges ?? []} />}
      <ProfileHeaderLayout
        cover={
          <ProfilePicture src={cover} label={t('editProfile.generalTab.coverPhotoLabel')}>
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
              sizes="(max-width: 1184px) 100vw, 1144px"
              unoptimized={Boolean(cover)}
              priority
            />
          </ProfilePicture>
        }
        coverAction={isOwner && !customActions && <EditCoverButton user={user} />}
        avatar={
          <>
            <ProfilePicture src={user.avatarUrl} label={t('editProfile.generalTab.profilePhotoLabel')} round>
              <Avatar src={user.avatarUrl} alt={name} initials={getUserInitials(name)} className="size-full" />
            </ProfilePicture>
            <AvatarMedallion badge={findPioneerInsignia(user.insignias)} />
          </>
        }
        identity={
          <>
            <h1 className="text-2xl leading-tight font-bold tracking-tight text-balance wrap-anywhere text-gray-950 dark:text-white">
              {name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
              <span className="min-w-0 text-sm wrap-anywhere text-gray-600 dark:text-neutral-400">@{user.username}</span>
              <InsigniaList items={user.insignias ?? []} />
            </div>
            <ProfileStats user={user} friendshipInfo={friendshipInfo} />
          </>
        }
        actions={customActions ?? (isOwner
          ? <><EditProfileButton user={user} /><CopyProfileLink username={user.username} /></>
          : <VisitorActions userId={user.userId} />)}
        details={
          <div className="mt-4 flex w-full max-w-sm flex-col items-center gap-2.5 text-sm text-gray-700 empty:hidden dark:text-neutral-300">
            {workplace && <span className="inline-flex max-w-full items-center gap-2 wrap-anywhere">
              <BriefcaseIcon className="size-4 shrink-0" aria-hidden />{workplace}
            </span>}
            {school && <span className="inline-flex max-w-full items-center gap-2 wrap-anywhere">
              <AcademicCapIcon className="size-4 shrink-0" aria-hidden />{school}
            </span>}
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
        }
        sidebar={sidebar}
      >
        {children}
      </ProfileHeaderLayout>
    </>
  );
}
