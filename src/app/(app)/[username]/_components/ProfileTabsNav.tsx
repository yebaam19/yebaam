'use client';

import { cn } from '@/lib/utils';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

const TABS = [
  ['publicaciones', 'publicaciones'],
  ['acerca-de', 'acercaDe'],
  ['amigos', 'amigos'],
  ['familias', 'familias'],
  ['mascotas', 'mascotas'],
  ['fotos', 'fotos'],
  ['videos', 'videos'],
] as const;

export type TabType = typeof TABS[number][0];

export function isValidTab(value: string | null): value is TabType {
  return TABS.some(([id]) => id === value);
}

export default function ProfileTabsNav({ activeTab }: { activeTab: TabType }) {
  const t = useTranslations('profile.tabs');
  const nav = useTranslations('nav.sections');
  const pathname = usePathname();
  const search = useSearchParams();
  const selected = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const link = selected.current;
    const strip = link?.parentElement;
    if (!link || !strip) return;
    const { left, right } = link.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    if (left < bounds.left) strip.scrollLeft += left - bounds.left;
    if (right > bounds.right) strip.scrollLeft += right - bounds.right;
  }, [activeTab]);

  return (
    <div className="@container/tabs sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-10 border-y border-gray-200 bg-white sm:rounded-xl sm:border @min-[56rem]/profile:rounded-t-none @min-[56rem]/profile:border-t-0 dark:border-neutral-800 dark:bg-neutral-900">
      <nav
        aria-label={nav('perfil')}
        className="flex justify-between gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] @min-[30rem]/tabs:gap-3 @min-[40rem]/tabs:gap-5 @min-[40rem]/tabs:px-5"
      >
        {TABS.map(([id, key]) => {
          const current = id === activeTab;
          const params = new URLSearchParams(search);
          params.delete('edit');
          if (id === 'publicaciones') params.delete('tab');
          else params.set('tab', id);
          const href = params.size ? `${pathname}?${params}` : pathname;

          return (
            <Link
              key={id}
              href={href as Route}
              prefetch={false}
              ref={current ? selected : undefined}
              aria-current={current ? 'page' : undefined}
              onNavigate={(event) => {
                event.preventDefault();
                if (current) return;
                window.history.pushState(null, '', href);
                const panel = document.getElementById('profile-content');
                if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView();
              }}
              className={cn(
                'inline-flex min-h-14 shrink-0 items-center border-b-[3px] pt-0.5 text-sm font-medium transition-colors @min-[30rem]/tabs:@max-[40rem]/tabs:text-[13px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green-700',
                current
                  ? 'border-green-700 font-semibold text-green-800 dark:border-green-400 dark:text-green-300'
                  : 'border-transparent text-gray-600 hover:text-gray-950 dark:text-neutral-300 dark:hover:text-white',
              )}
            >
              {t(key)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
