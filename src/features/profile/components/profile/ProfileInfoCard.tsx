'use client';

import { PencilSquareIcon } from '@/components/icons/heroicons-shim';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { UserProfile } from '../../interfaces/profile.interfaces';
import { useProfileStore } from '../../store/profile.store';

const PersonalDialog = dynamic(() => import('../dialogs/PersonalDialog'));

interface ProfileInfoCardProps {
  user: UserProfile;
  loggedInUserId: string;
}

export default function ProfileInfoCard({ user, loggedInUserId }: ProfileInfoCardProps) {
  const t = useTranslations('profile.sidebar');
  const [editOpen, setEditOpen] = useState(false);
  const current = useProfileStore((state) => state.currentProfile);
  const profile = current?.userId === user.userId ? current : user;
  const isOwner = loggedInUserId === user.userId;
  const bio = profile.bio?.trim();
  if (!bio && !isOwner) return null;

  return (
    <section className={bio ? 'p-5' : 'px-5 py-1'}>
      {bio && (
        <>
          <h2 className="font-semibold">{t('info')}</h2>
          <p className="mt-2 line-clamp-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-gray-700 dark:text-neutral-300">
            {bio}
          </p>
        </>
      )}
      {isOwner && (
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-green-800 hover:underline dark:text-green-400"
        >
          <PencilSquareIcon className="size-4" aria-hidden />
          {t('editInfo')}
        </button>
      )}
      {isOwner && editOpen && <PersonalDialog user={profile} open onOpenChange={setEditOpen} />}
    </section>
  );
}
