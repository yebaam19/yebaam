import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import common from '../../../../../messages/es/common.json';
import musica from '../../../../../messages/es/musica.json';
import { listAdminAlbums } from '../../actions/albums.actions';
import type { AdminAlbumListItem, AdminAlbumPage } from '../../types/music.types';
import { AdminAlbumsList } from './AdminAlbumsList';

vi.mock('../../actions/albums.actions', () => ({ listAdminAlbums: vi.fn() }));
vi.mock('@/features/professional-profile/components/dialogs', () => ({
  DeleteConfirmDialog: () => null,
}));
vi.mock('./AdminAlbumEditor', () => ({ AdminAlbumEditor: () => null }));

const album: AdminAlbumListItem = {
  id: 'album-test',
  slug: 'album-de-prueba',
  title: 'Álbum de prueba',
  year: null,
  country: null,
  format: 'lp',
  cover_cf_image_id: null,
  catalog_number: null,
  condition: null,
  for_trade: false,
  artist_id: 'artist-test',
  artist_name: 'Artista de prueba',
  track_count: 0,
};

function renderList(initialAlbums: AdminAlbumPage | null) {
  render(
    <NextIntlClientProvider locale="es" messages={{ common, musica }}>
      <AdminAlbumsList initialAlbums={initialAlbums} />
    </NextIntlClientProvider>,
  );
}

describe('AdminAlbumsList', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows a recoverable initial error and loads the first page on retry', async () => {
    vi.mocked(listAdminAlbums)
      .mockResolvedValueOnce({ ok: false, error: 'Internal database error' })
      .mockResolvedValueOnce({ ok: true, data: { rows: [album], pages: 1, total: 1 } });
    renderList(null);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los álbumes.');
    expect(screen.queryByText('0 álbumes')).not.toBeInTheDocument();
    expect(screen.queryByText('No hay álbumes.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los álbumes.');
    expect(screen.queryByText('Internal database error')).not.toBeInTheDocument();
    expect(listAdminAlbums).toHaveBeenLastCalledWith('', 1);

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('cell', { name: album.title })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('1 álbum')).toBeVisible();
  });

  it('shows zero albums for a successful empty response', () => {
    renderList({ rows: [], pages: 1, total: 0 });
    expect(screen.getByText('0 álbumes')).toBeVisible();
    expect(screen.getByText('No hay álbumes.')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows loaded albums and requests the selected page or title search', async () => {
    vi.mocked(listAdminAlbums).mockResolvedValue({ ok: true, data: { rows: [album], pages: 1, total: 1 } });
    renderList({ rows: [album], pages: 2, total: 201 });
    expect(screen.getByRole('cell', { name: album.title })).toBeVisible();
    expect(screen.getByText('201 álbumes')).toBeVisible();

    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '2' } });
    await screen.findByText('1 álbum');
    expect(listAdminAlbums).toHaveBeenLastCalledWith('', 2);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Álbum de prueba' } });
    await screen.findByText('1 álbum');
    expect(listAdminAlbums).toHaveBeenLastCalledWith('Álbum de prueba', 1);
  });
});
