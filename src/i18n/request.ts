import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from './locales';
import { ALL_NAMESPACES, type Namespace } from './route-namespaces';

async function loadMessages(locale: Locale, namespaces: readonly Namespace[]) {
  const messages: Record<string, unknown> = {};
  await Promise.all(
    namespaces.map(async (ns) => {
      try {
        const mod = await import(`../../messages/${locale}/${ns}.json`);
        messages[ns] = mod.default;
      } catch {
        // Namespace not yet translated for this locale — skip silently.
      }
    }),
  );
  return messages;
}

// Server components can request any namespace. AppIntlProvider controls which
// messages cross the client boundary and handles soft navigation separately.
export default getRequestConfig(async () => {
  const cookieStore = await cookies();

  const raw = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  return { locale, messages: await loadMessages(locale, ALL_NAMESPACES) };
});
