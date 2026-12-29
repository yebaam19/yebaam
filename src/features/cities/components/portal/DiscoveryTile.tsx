import Image from 'next/image';
import Link from 'next/link';
import type { ComponentType } from 'react';

interface DiscoveryTileProps {
  href: string;
  label: string;
  coverImageUrl?: string;
  Icon?: ComponentType<{ className?: string }>;
  /** Numeric badge rendered top-right. Hidden when 0 or undefined. */
  count?: number;
  /** Already-translated "Soon" pill label rendered top-right when the
   *  section is coming-soon AND `count` is empty. Keeps i18n out of the
   *  tile so it stays renderable in both RSC and client trees. */
  comingSoonLabel?: string;
  /** Stable id forwarded as `data-section-id` for tests/analytics. */
  sectionId?: string;
}

/**
 * Image-backed picture-card tile for the city detail "Explora <city>" grid.
 * Pure presentational — receives a pre-resolved href + i18n-translated strings, so it stays
 * renderable inside both RSC and client trees.
 */
export function DiscoveryTile({
  href,
  label,
  coverImageUrl,
  Icon,
  count,
  comingSoonLabel,
  sectionId,
}: DiscoveryTileProps) {
  const showCountPill = typeof count === 'number' && count > 0;
  const showComingSoonPill = !showCountPill && Boolean(comingSoonLabel);

  return (
    <Link
      href={href as `/${string}`}
      aria-label={showComingSoonPill ? `${label}, ${comingSoonLabel}` : label}
      data-section-id={sectionId}
      className="group relative flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 sm:aspect-[4/3] sm:overflow-hidden sm:rounded-2xl"
    >
      <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-primary-900 sm:absolute sm:inset-0 sm:size-full sm:rounded-none">
        {coverImageUrl ? (
          <Image
            src={coverImageUrl}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 639px) 48px, (max-width: 1024px) 50vw, 25vw"
            className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
          />
        ) : Icon && (
          <Icon className="m-3 size-6 text-primary-200" />
        )}
        <div className="absolute inset-0 hidden bg-linear-to-t from-black/85 via-black/35 to-transparent sm:block" />
      </div>
      <h3 className="min-w-0 flex-1 text-sm font-medium wrap-anywhere group-hover:text-primary-800 sm:absolute sm:inset-x-0 sm:bottom-0 sm:p-4 sm:text-base sm:font-semibold sm:leading-tight sm:text-white sm:group-hover:text-white dark:group-hover:text-primary-300 dark:sm:group-hover:text-white">
        {label}
      </h3>

      {showCountPill && (
        <span className="shrink-0 sm:absolute sm:right-2 sm:top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-600 px-2 text-[11px] font-semibold text-white shadow-sm">
          {count}
        </span>
      )}
      {showComingSoonPill && (
        <span className="shrink-0 sm:absolute sm:right-2 sm:top-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 shadow-sm dark:bg-amber-900/60 dark:text-amber-200">
          {comingSoonLabel}
        </span>
      )}
    </Link>
  );
}
