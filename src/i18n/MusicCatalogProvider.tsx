'use client';

import { use, useMemo, type ReactNode } from 'react';
import { preload } from 'react-dom';
import { usePathname } from 'next/navigation';
import { NextIntlClientProvider, useLocale, useMessages, type AbstractIntlMessages } from 'next-intl';
import { ALL_NAMESPACES } from './route-namespaces';
import { catalogScope, MUSIC_SHELL_NAMESPACES, type MusicCatalogAssets } from './music-catalog';

type CatalogGroup = keyof MusicCatalogAssets;
const pending = new Map<string, Promise<AbstractIntlMessages>>();
const shell = new Set<string>(MUSIC_SHELL_NAMESPACES);
const origin = process.env.NEXT_PUBLIC_I18N_ASSET_BASE?.replace(/\/+$/, '') || '/i18n-assets';

async function bundledMessages(locale: string, group: CatalogGroup): Promise<AbstractIntlMessages> {
  const namespaces = group === 'additional'
    ? ALL_NAMESPACES.filter(n => n !== 'musica' && n !== 'blogs' && !shell.has(n))
    : [group === 'music' ? 'musica' : 'blogs'];
  const entries = await Promise.all(namespaces.map(async namespace => {
    const { default: messages } = await import(`../../messages/${locale}/${namespace}.json`);
    return [namespace, messages];
  }));
  return Object.fromEntries(entries);
}

async function load(locale: string, group: CatalogGroup, file: string): Promise<AbstractIntlMessages> {
  if (typeof window !== 'undefined') {
    const urls = new Set([`${origin}/${file}`, `/i18n-assets/${file}`]);
    for (const url of urls) {
      try {
        const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(5000) });
        if (response.ok) return await response.json();
      } catch { /* A missing CDN asset can still be served by this build. */ }
    }
  }
  return bundledMessages(locale, group);
}

function catalog(locale: string, group: CatalogGroup, file: string) {
  let promise = pending.get(file);
  if (!promise) {
    promise = load(locale, group, file);
    pending.set(file, promise);
  }
  return promise;
}

export function MusicCatalogProvider({ assets, children }: { assets: MusicCatalogAssets | null; children: ReactNode }) {
  const locale = useLocale();
  const shellMessages = useMessages();
  const pathname = usePathname();
  const scope = catalogScope(pathname);
  if (assets) preload(`${origin}/${assets.music}`, { as: 'fetch', crossOrigin: 'anonymous' });
  const more = assets && scope === 'all' ? catalog(locale, 'additional', assets.additional) : null;
  const blog = assets && scope !== 'music' ? catalog(locale, 'blogs', assets.blogs) : null;
  const music = assets ? use(catalog(locale, 'music', assets.music)) : null;
  const blogs = blog ? use(blog) : null;
  const additional = more ? use(more) : null;
  const messages = useMemo(() => music ? { ...shellMessages, ...music, ...blogs, ...additional } : shellMessages,
    [shellMessages, music, blogs, additional]);
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>;
}
