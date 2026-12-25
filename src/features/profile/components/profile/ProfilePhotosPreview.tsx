'use client';

import { useAuth } from '@/features/auth/context/auth-context';
import { withImageVariant } from '@/lib/media/urls';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useUserPhotos } from '../../hooks/useProfile';
import { useProfileMediaStore } from '../../store/profile-media.store';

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
      <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-lg">
        {photos.map((photo) => (
          <Link
            key={photo.id}
            href={`/${username}?tab=fotos`}
            prefetch={false}
            className="relative aspect-square bg-neutral-100 hover:opacity-90 dark:bg-neutral-800"
          >
            <Image
              src={withImageVariant(photo.url, 'thumbnail')}
              alt={('caption' in photo && photo.caption) || t('photos')}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 33vw, 120px"
              unoptimized
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
