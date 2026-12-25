import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useMessages } from 'next-intl';
import { Suspense } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { MusicCatalogProvider } from '@/i18n/MusicCatalogProvider';

const route = vi.hoisted(() => ({ path: '/feed' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.path }));

const assets = { shell: 'shell.json', music: 'music.json', blogs: 'blogs.json', additional: 'additional.json' };

function Namespaces() {
  return <output>{Object.keys(useMessages()).sort().join(',')}</output>;
}

function entry(publicEntry: boolean) {
  return (
    <NextIntlClientProvider locale="es" messages={publicEntry ? { auth: {} } : { feed: {}, stories: {} }}>
      <Suspense fallback={null}>
        <MusicCatalogProvider assets={assets} publicEntry={publicEntry}>
          <Namespaces />
        </MusicCatalogProvider>
      </Suspense>
    </NextIntlClientProvider>
  );
}

afterEach(() => {
  route.path = '/feed';
  vi.unstubAllGlobals();
});

it('uses inline feed messages until navigating to another section', async () => {
  const fetch = vi.fn(async (url: string) =>
    Response.json({ [url.slice(url.lastIndexOf('/') + 1).split('.')[0]]: {} }));
  vi.stubGlobal('fetch', fetch);
  const { rerender } = render(entry(false));
  expect(screen.getByText('feed,stories')).toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();

  route.path = '/feed/article';
  await act(async () => rerender(entry(false)));
  expect(await screen.findByText('additional,blogs,feed,music,stories')).toBeInTheDocument();
});

it('fetches only the shared shell when entering the feed from login', async () => {
  const fetch = vi.fn(async () => Response.json({ feed: {}, stories: {} }));
  vi.stubGlobal('fetch', fetch);
  route.path = '/login';
  const { rerender } = render(entry(true));
  expect(fetch).not.toHaveBeenCalled();

  route.path = '/feed';
  await act(async () => rerender(entry(true)));
  expect(await screen.findByText('auth,feed,stories')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/shell\.json$/), expect.anything());
});
