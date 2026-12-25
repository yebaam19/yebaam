'use client';

import { useAuth } from '@/features/auth/context/auth-context';
import { friendshipsService } from '@/features/friendships/services/friendships.service';
import { useFriendshipsStore } from '@/features/friendships/store/friendships.store';
import { useFetch } from '@/lib/hooks/useFetch';
import { getUserDisplayName, getUserInitials } from '@/lib/user-helpers';
import Avatar from '@/ui/Avatar';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

interface ProfileFriendsPreviewProps {
  userId: string;
  username: string;
}

export default function ProfileFriendsPreview({ userId, username }: ProfileFriendsPreviewProps) {
  const t = useTranslations('profile.sidebar');
  const common = useTranslations('common');
  const { user } = useAuth();
  const isOwner = user?.id === userId;
  const ownFriends = useFriendshipsStore((state) => state.friends);
  const initialized = useFriendshipsStore((state) => state.isInitialized);
  const { data } = useFetch(
    ['friendships', 'preview', user?.id, userId],
    () => friendshipsService.getFriendsPreview(userId),
    { enabled: Boolean(user?.id) && !isOwner, staleTime: 60_000 },
  );
  const preview = isOwner ? ownFriends.slice(0, 6) : data;
  if (!preview?.length) {
    if (!isOwner || !initialized) return null;
    return (
      <section className="p-5">
        <h2 className="font-semibold">{t('friends')}</h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-neutral-300">{t('friendsEmptyOwn')}</p>
        <Link href={'/friends?tab=suggestions' as Route} className="mt-2 inline-block text-sm font-medium text-green-800 hover:underline dark:text-green-400">
          {t('explorePeople')}
        </Link>
      </section>
    );
  }

  return (
    <section className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('friends')}</h2>
        <Link
          href={`/${username}?tab=amigos`}
          prefetch={false}
          aria-label={t('viewAllFriends')}
          className="text-sm font-medium text-green-800 hover:underline dark:text-green-400"
        >
          {common('viewAll')}
        </Link>
      </div>
      <div className="grid grid-cols-3 gap-x-2 gap-y-3">
        {preview.map((friend) => {
          const name = getUserDisplayName(friend);
          return (
            <Link
              key={friend.friendId}
              href={`/${friend.username}` as Route}
              prefetch={false}
              aria-label={name}
              className="group flex min-w-0 flex-col items-center gap-1"
            >
              <Avatar src={friend.avatar} alt="" initials={getUserInitials(name)} className="w-full max-w-16" />
              <span className="max-w-full truncate text-xs text-gray-700 group-hover:underline dark:text-neutral-300">
                {friend.firstName || friend.username}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
