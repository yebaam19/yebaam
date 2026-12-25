'use client';

import {
  EllipsisHorizontalIcon,
  FlagIcon,
  LockClosedIcon,
  UserMinusIcon,
  UserPlusIcon,
} from '@/components/icons/heroicons-shim';
import { useFriendshipsStore } from '@/features/friendships/store/friendships.store';
import { Dialog, DialogPanel, DialogTitle, Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

interface ProfileActionsMenuProps {
  userId: string;
  isFriends?: boolean;
}

export default function ProfileActionsMenu({ userId, isFriends = false }: ProfileActionsMenuProps) {
  const t = useTranslations('profile.actions');
  const nav = useTranslations('nav');
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const friendshipId = useFriendshipsStore((state) =>
    isFriends ? state.friends.find((friend) => friend.friendId === userId)?.friendshipId : undefined,
  );
  const removeFriend = useFriendshipsStore((state) => state.removeFriend);

  async function confirmUnfriend() {
    if (!friendshipId || removing) return;
    setRemoving(true);
    try {
      await removeFriend(friendshipId);
      setConfirming(false);
    } catch {
      // The friendship store reports the failure. Keep the confirmation open for retry.
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Menu as="div">
      <MenuButton
        aria-label={t('moreActions')}
        className="grid size-10 place-items-center rounded-lg bg-gray-100 text-gray-900 hover:bg-gray-200 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700"
      >
        <EllipsisHorizontalIcon className="size-5" aria-hidden />
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        className="z-50 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white p-1 text-sm shadow-lg [--anchor-gap:0.375rem] dark:border-neutral-700 dark:bg-neutral-900"
      >
        {friendshipId && (
          <MenuItem>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-red-700 data-focus:bg-red-50 dark:text-red-400 dark:data-focus:bg-red-950"
            >
              <UserMinusIcon className="size-4" aria-hidden />
              {t('removeFriend')}
            </button>
          </MenuItem>
        )}
        {[
          { label: nav('follow'), Icon: UserPlusIcon },
          { label: t('blockUser'), Icon: LockClosedIcon },
          { label: t('reportUser'), Icon: FlagIcon },
        ].map(({ label, Icon }) => (
          <MenuItem key={label} disabled>
            <span className="flex items-center gap-2 px-3 py-2.5 text-gray-600 dark:text-neutral-400">
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
              <span className="ml-auto text-xs">{nav('badges.pronto')}</span>
            </span>
          </MenuItem>
        ))}
      </MenuItems>

      <Dialog open={confirming} onClose={() => !removing && setConfirming(false)} className="relative z-50">
        <div className="fixed inset-0 bg-black/50" aria-hidden />
        <div className="fixed inset-0 grid place-items-center overflow-y-auto p-4">
          <DialogPanel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-neutral-900">
            <DialogTitle className="text-lg font-semibold">{t('unfriendTitle')}</DialogTitle>
            <p className="mt-2 text-sm text-gray-600 dark:text-neutral-300">{t('unfriendDescription')}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={removing}
                className="rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium hover:bg-gray-200 disabled:opacity-50 dark:bg-neutral-800"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={confirmUnfriend}
                disabled={removing || !friendshipId}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {removing ? t('removing') : t('remove')}
              </button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </Menu>
  );
}
