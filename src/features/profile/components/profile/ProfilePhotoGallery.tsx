'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { withImageVariant } from '@/lib/media/urls';
import ProfilePhotoViewer from './ProfilePhotoViewer';

const focus = 'cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white';

interface Photo {
  id: string;
  url: string;
  caption?: string | null;
}

export function ProfilePhotoGallery({ photos, preview = false }: { photos: Photo[]; preview?: boolean }) {
  const t = useTranslations('common.photoViewer');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const index = photos.findIndex(photo => photo.id === selectedId);
  const selected = photos[index];
  const total = photos.length;

  function move(step: number) {
    setSelectedId(photos[(index + step + total) % total].id);
  }

  return (
    <>
      <div className={preview
        ? 'grid grid-cols-3 gap-1 overflow-hidden rounded-lg'
        : 'grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4'
      }>
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            aria-haspopup="dialog"
            aria-label={t('open', { current: i + 1, total })}
            onClick={() => setSelectedId(photo.id)}
            className={`${focus} group relative aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-800 ${preview ? '' : 'rounded-lg'}`}
          >
            <Image
              src={withImageVariant(photo.url, 'thumbnail')}
              alt={photo.caption || t('position', { current: i + 1, total })}
              fill
              sizes={preview ? '(max-width: 1024px) 33vw, 120px' : '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
              className="object-cover transition-opacity group-hover:opacity-90"
              unoptimized
            />
          </button>
        ))}
      </div>
      {selected && (
        <ProfilePhotoViewer
          url={selected.url}
          title={t('position', { current: index + 1, total })}
          caption={selected.caption}
          onClose={() => setSelectedId(null)}
          onMove={total > 1 ? move : undefined}
        />
      )}
    </>
  );
}

interface ProfilePictureProps {
  src?: string | null;
  label: string;
  children: ReactNode;
  round?: boolean;
}

export function ProfilePicture({ src, label, children, round }: ProfilePictureProps) {
  const [open, setOpen] = useState(false);
  if (!src) return children;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        className={`${focus} relative block size-full ${round ? 'rounded-full' : ''}`}
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      {open && <ProfilePhotoViewer url={src} title={label} onClose={() => setOpen(false)} />}
    </>
  );
}
