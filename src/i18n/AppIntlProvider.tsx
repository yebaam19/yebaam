import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { MusicCatalogProvider } from './MusicCatalogProvider';
import { MUSIC_SHELL_NAMESPACES, type MusicCatalogAssets } from './music-catalog';
import { PATHNAME_HEADER } from './route-namespaces';

const assets: Record<string, MusicCatalogAssets> = JSON.parse(process.env.YEBAAM_MUSIC_CATALOGS || '{}');

export async function AppIntlProvider({ children }: { children: ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const pilot = assets[locale] && (await headers()).get(PATHNAME_HEADER) === '/musica' ? assets[locale] : null;
  const inline = pilot ? Object.fromEntries(MUSIC_SHELL_NAMESPACES.map(key => [key, messages[key]])) : messages;
  return (
    <NextIntlClientProvider locale={locale} messages={inline}>
      <MusicCatalogProvider assets={pilot}>{children}</MusicCatalogProvider>
    </NextIntlClientProvider>
  );
}
