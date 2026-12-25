import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { getAlbumBySlug } from './music.server';

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [] }) }));
vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'local-test');
});

afterEach(() => vi.unstubAllGlobals());
afterAll(() => vi.unstubAllEnvs());

it('requests the full album with optional relations and ordered tracks in one read', async () => {
  const row = {
    id: 'album', artist: { name: 'Artist' }, label: null,
    tracks: [{ id: 'one', credits: [{ role: 'writer' }] }, { id: 'two', credits: [] }],
  };
  const request = vi.fn<(url: string) => Promise<Response>>().mockResolvedValue(Response.json([row]));
  vi.stubGlobal('fetch', request);
  expect(await getAlbumBySlug('album')).toEqual(row);
  expect(request).toHaveBeenCalledOnce();
  const url = new URL(request.mock.calls[0][0]);
  expect(url.pathname).toBe('/rest/v1/music_albums');
  expect(url.searchParams.get('slug')).toBe('eq.album');
  expect(url.searchParams.get('select')).toBe(
    '*,artist:music_artists(id,name,slug,photo_cf_image_id),label:music_labels(id,name,slug),' +
    'tracks:music_tracks(*,credits:music_track_credits(*))',
  );
  expect(url.searchParams.get('tracks.order')).toBe('side.asc.nullsfirst,position.asc');
});

it('keeps an album visible if the artist is hidden and the tracks are empty', async () => {
  vi.stubGlobal('fetch', async () => Response.json([{ artist_id: 'id', artist: null, label: null, tracks: [] }]));
  expect(await getAlbumBySlug('empty')).toMatchObject({
    artist: { id: 'id', name: 'Desconocido', slug: '', photo_cf_image_id: null },
    label: null, tracks: [],
  });
});

it('returns null for an inaccessible album', async () => {
  vi.stubGlobal('fetch', async () => Response.json([]));
  expect(await getAlbumBySlug('missing')).toBeNull();
});
