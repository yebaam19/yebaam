'use client';

import { useAuth } from '@/features/auth/context/auth-context';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useUserPhotos } from '../../hooks/useProfile';
import { useProfileMediaStore } from '../../store/profile-media.store';
import { ProfilePhotoGallery } from './ProfilePhotoGallery';

interface ProfilePhotosPreviewProps {
  userId: string;
  username: string;
}

export default function ProfilePhotosPreview({ userId, username }: ProfilePhotosPreviewProps) {
  const t = useTranslations('profile.sidebar');
  const { user } = useAuth();
  const isOwner = user?.id === userId;
  const { photos: publicPhotos } = useUserPhotos(isOwner ? undefined : userId);
  const myPhotos = useProfileMediaStore((state) => state.photos);
  const photosError = useProfileMediaStore((state) => state.photosError);
  const fetchMyPhotos = useProfileMediaStore((state) => state.fetchMyPhotos);

  useEffect(() => {
    if (isOwner && !useProfileMediaStore.getState().isLoadingPhotos) {
      // The full gallery handles load errors. Omit unavailable previews here.
      void fetchMyPhotos().catch(() => {});
    }
  }, [isOwner, fetchMyPhotos]);

  if (isOwner && photosError) return null;
  const photos = (isOwner ? myPhotos : publicPhotos).filter((photo) => photo.url).slice(0, 6);
  if (!photos.length) return null;

  return (
    <section className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('photos')}</h2>
        <Link href={`/${username}?tab=fotos`} prefetch={false} className="text-sm font-medium text-green-800 hover:underline dark:text-green-400">
          {t('viewAllPhotos')}
        </Link>
      </div>
      <ProfilePhotoGallery photos={photos} preview />
    </section>
  );
}
