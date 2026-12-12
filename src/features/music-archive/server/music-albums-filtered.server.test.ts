import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), clubs: vi.fn() }));
vi.mock('react', () => ({ cache: (fn: unknown) => fn }));
vi.mock('@/utils/supabase/server', () => ({ getServerClient: async () => ({ from: mocks.from }) }));
vi.mock('./clubs/metadata.server', () => ({ listMusicClubs: mocks.clubs }));

import { listAlbumsFiltered } from './music-albums-filtered.server';

beforeEach(() => vi.resetAllMocks());

it('reuses the visible club list for genre filters without repeating genre and club lookups', async () => {
  mocks.clubs.mockResolvedValue([
    { id: 'salsa-club', genre_slug: 'salsa' },
    { id: 'jazz-club', genre_slug: 'jazz' },
  ]);
  const albums = { in: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), overrideTypes: vi.fn() };
  albums.overrideTypes.mockResolvedValue({ data: [{ id: 'album-1', artist: null }] });
  const select = vi.fn().mockReturnValue(albums);
  mocks.from.mockReturnValue({ select });

  expect(await listAlbumsFiltered({ genreSlug: 'salsa' })).toEqual([{ id: 'album-1', artist: null }]);
  expect(mocks.from.mock.calls).toEqual([['music_albums']]);
  expect(select).toHaveBeenCalledWith(expect.stringContaining('artist:music_artists(name),music_album_clubs!inner()'));
  expect(albums.in).toHaveBeenCalledWith('music_album_clubs.club_id', ['salsa-club']);
  expect(albums.limit).toHaveBeenCalledWith(60);
});

it('keeps albums without club membership when filtering only by country', async () => {
  const albums = { eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), overrideTypes: vi.fn() };
  albums.overrideTypes.mockResolvedValue({ data: [] });
  const select = vi.fn().mockReturnValue(albums);
  mocks.from.mockReturnValue({ select });

  await listAlbumsFiltered({ country: 'CO', limit: 12 });
  expect(mocks.clubs).not.toHaveBeenCalled();
  expect(select).toHaveBeenCalledWith(expect.not.stringContaining('!inner'));
  expect(albums.eq).toHaveBeenCalledWith('country', 'CO');
  expect(albums.limit).toHaveBeenCalledWith(12);
});

it('returns an empty page without database lookups when no visible club matches', async () => {
  mocks.clubs.mockResolvedValue([{ id: 'jazz-club', genre_slug: 'jazz' }]);
  expect(await listAlbumsFiltered({ genreSlug: 'salsa' })).toEqual([]);
  expect(mocks.from).not.toHaveBeenCalled();
});
