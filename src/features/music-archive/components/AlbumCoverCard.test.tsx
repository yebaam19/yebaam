import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { AlbumCoverCard } from './AlbumCoverCard';
import { MediaTagChips } from './media/MediaTagChips';

vi.mock('next/link', () => ({
  default: ({ href, children, prefetch }: { href: string; children: ReactNode; prefetch?: boolean }) => (
    <a href={href} data-prefetch={prefetch}>{children}</a>
  ),
}));
vi.mock('@/lib/media/urls', () => ({ imageUrl: (id: string, variant: string) => `/${id}/${variant}` }));

const album = {
  id: 'one', slug: 'first', title: 'Primero', artist_id: 'artist', cover_cf_image_id: 'cover',
  year: 2025, decade: null, country: null, for_trade: false,
};

it('keeps the first cover eager and the rest lazy without prefetching album details', () => {
  const messages = { musica: { albumCard: { coverAlt: 'Carátula de {title}' } } };
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <AlbumCoverCard album={album} isLcp />
      <AlbumCoverCard album={{ ...album, id: 'two', slug: 'second', title: 'Segundo' }} />
    </NextIntlClientProvider>,
  );
  const links = screen.getAllByRole('link');
  expect(links.map(link => link.getAttribute('href'))).toEqual(['/musica/albumes/first', '/musica/albumes/second']);
  for (const link of links) expect(link).toHaveAttribute('data-prefetch', 'false');
  const first = screen.getByAltText('Carátula de Primero');
  expect(first).toHaveAttribute('src', '/cover/thumbnail');
  expect(first).toHaveAttribute('loading', 'eager');
  expect(first).toHaveAttribute('fetchpriority', 'high');
  expect(screen.getByAltText('Carátula de Segundo')).toHaveAttribute('loading', 'lazy');
});

it.each([true, false])('opens album tags on demand (compact = %s)', compact => {
  render(<MediaTagChips artists={[]} clubs={[]} albums={[album]} compact={compact} />);
  const link = screen.getByRole('link', { name: 'Primero' });
  expect(link).toHaveAttribute('href', '/musica/albumes/first');
  expect(link).toHaveAttribute('data-prefetch', 'false');
});
