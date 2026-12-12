import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { GenreBrowser } from '@/features/music-archive/components/genre/GenreBrowser';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const genres = [{ id: '1', name: 'Salsa', slug: 'salsa' }, { id: '2', name: 'Jazz', slug: 'jazz' }];
const props = { genres, currentParams: { forTrade: true, decade: 1980 } };

it('mounts closed families on demand and preserves the active filters', async () => {
  const view = render(<GenreBrowser {...props} />);
  expect(screen.queryByText('Jazz')).toBeNull();
  fireEvent.click(screen.getByText('genreFamilies.jazz'));
  const link = await screen.findByRole('link', { name: 'Jazz' });
  expect(link).toHaveAttribute('href', '/musica?decade=1980&trade=1&genre=jazz');
  view.rerender(<GenreBrowser {...props} activeSlug="jazz" />);
  expect(screen.getByRole('link', { name: 'Jazz' })).toHaveAttribute('href', '/musica?decade=1980&trade=1');
});

it('searches genres that have not been expanded', () => {
  render(<GenreBrowser {...props} />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'jazz' } });
  expect(screen.getByText('Jazz')).toBeVisible();
});
