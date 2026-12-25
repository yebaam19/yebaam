'use client';

import { use, useMemo, type ReactNode } from 'react';
import { preload } from 'react-dom';
import { usePathname } from 'next/navigation';
import { NextIntlClientProvider, useLocale, useMessages, type AbstractIntlMessages } from 'next-intl';
import { ALL_NAMESPACES } from './route-namespaces';
import { catalogScope, MUSIC_SHELL_NAMESPACES, usesPublicPageMessages, type MusicCatalogAssets } from './music-catalog';

type CatalogGroup = keyof MusicCatalogAssets;
const pending = new Map<string, Promise<AbstractIntlMessages>>();
const shell = new Set<string>(MUSIC_SHELL_NAMESPACES);
const origin = process.env.NEXT_PUBLIC_I18N_ASSET_BASE?.replace(/\/+$/, '') || '/i18n-assets';

async function bundledMessages(locale: string, group: CatalogGroup): Promise<AbstractIntlMessages> {
  const namespaces = group === 'additional'
    ? ALL_NAMESPACES.filter(n => n !== 'musica' && n !== 'blogs' && !shell.has(n))
    : group === 'shell' ? MUSIC_SHELL_NAMESPACES : [group === 'music' ? 'musica' : 'blogs'];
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

interface Props {
  assets: MusicCatalogAssets | null;
  publicEntry: boolean;
  children: ReactNode;
}

export function MusicCatalogProvider({ assets: entryAssets, publicEntry, children }: Props) {
  const locale = useLocale();
  const shellMessages = useMessages();
  const pathname = usePathname();
  const assets = publicEntry && usesPublicPageMessages(pathname) ? null : entryAssets;
  const scope = catalogScope(pathname);
  const shellRequest = publicEntry && assets ? catalog(locale, 'shell', assets.shell) : null;
  const sections = scope === 'shell' ? null : assets;
  if (sections) preload(`${origin}/${sections.music}`, { as: 'fetch', crossOrigin: 'anonymous' });
  const more = sections && scope === 'all' ? catalog(locale, 'additional', sections.additional) : null;
  const blog = sections && scope !== 'music' ? catalog(locale, 'blogs', sections.blogs) : null;
  const music = sections ? use(catalog(locale, 'music', sections.music)) : null;
  const appShell = shellRequest ? use(shellRequest) : null;
  const blogs = blog ? use(blog) : null;
  const additional = more ? use(more) : null;
  const messages = useMemo(
    () => appShell || music ? { ...shellMessages, ...appShell, ...music, ...blogs, ...additional } : shellMessages,
    [shellMessages, appShell, music, blogs, additional]);
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>;
}
