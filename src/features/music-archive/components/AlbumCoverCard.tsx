'use client';

import Link from 'next/link';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { EllipsisHorizontalIcon, PlayIcon } from '@/components/icons/heroicons-shim';
import { imageUrl } from '@/lib/media/urls';
import type { AlbumCardRow } from '../server/album-card-fields';

interface Props {
  album: AlbumCardRow;
  artistName?: string;
  prefetch?: false;
  /** First card of a grid: it is the LCP element, so don't lazy-load it. */
  isLcp?: boolean;
}

export function AlbumCoverCard({ album, artistName, prefetch, isLcp = false }: Props) {
  const t = useTranslations('musica');
  const cover = album.cover_cf_image_id ? imageUrl(album.cover_cf_image_id, 'thumbnail') : null;
  return (
    <div className="group relative">
      <Link
        prefetch={prefetch}
        href={`/musica/albumes/${album.slug}` as Route}
        className="block overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
          {cover ? (
            <img
              src={cover}
              alt={t('albumCard.coverAlt', { title: album.title })}
              className="h-full w-full object-cover transition group-hover:scale-[1.02]"
              {...(isLcp
                ? { loading: 'eager' as const, fetchPriority: 'high' as const }
                : { loading: 'lazy' as const })}
              decoding="async"
            />
          ) : (
            <>
              <div
                aria-hidden="true"
                className="h-full w-full bg-zinc-950 bg-[url('/music/album-waveform.svg')] bg-size-[100%_100%] bg-origin-content bg-no-repeat px-2 py-3"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-md transition group-hover:scale-105">
                  <PlayIcon className="h-6 w-6 translate-x-[1px] text-zinc-900" />
                </span>
              </div>
            </>
          )}
          {album.for_trade && (
            <span className="absolute left-2 top-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shadow">
              {t('albumCard.tradeBadge')}
            </span>
          )}
        </div>
        <div className="flex items-start justify-between gap-2 p-3 pr-9">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {album.title}
            </p>
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              {artistName ? `${artistName} · ` : ''}
              {album.year ?? (album.decade ? `${album.decade}s` : t('albumCard.yearDash'))}
              {album.country ? ` · ${album.country}` : ''}
            </p>
          </div>
        </div>
      </Link>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-2 rounded-full p-1.5 text-zinc-400"
      >
        <EllipsisHorizontalIcon className="h-5 w-5" />
      </span>
    </div>
  );
}
