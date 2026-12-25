import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { MusicCatalogProvider } from './MusicCatalogProvider';
import { catalogScope, MUSIC_SHELL_NAMESPACES, PUBLIC_PAGE_NAMESPACES, usesPublicPageMessages, type MusicCatalogAssets } from './music-catalog';
import { PATHNAME_HEADER } from './route-namespaces';

const assets: Record<string, MusicCatalogAssets> = JSON.parse(process.env.YEBAAM_MUSIC_CATALOGS || '{}');

export async function AppIntlProvider({ children }: { children: ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const path = assets[locale] ? (await headers()).get(PATHNAME_HEADER) : null;
  const publicEntry = usesPublicPageMessages(path);
  const catalog = publicEntry || path === '/musica' || catalogScope(path) === 'shell' ? assets[locale] : null;
  const keys = publicEntry ? PUBLIC_PAGE_NAMESPACES : MUSIC_SHELL_NAMESPACES;
  const inline = catalog ? Object.fromEntries(keys.map(key => [key, messages[key]])) : messages;
  return (
    <NextIntlClientProvider locale={locale} messages={inline}>
      <MusicCatalogProvider assets={catalog} publicEntry={publicEntry}>{children}</MusicCatalogProvider>
    </NextIntlClientProvider>
  );
}
