import 'server-only';
import { cache } from 'react';
import { ALBUM_CARD_FIELDS, type AlbumCardWithArtist } from './album-card-fields';
import { getServerClient } from '@/utils/supabase/server';
import type {
  AlbumWithDetails,
  ArtistWithDiscography,
  LabelWithDiscography,
  MusicAlbumRow,
  MusicArtistRow,
  MusicLabelRow,
  MusicSearchHit,
} from '../types/music.types';

export { searchMusic, searchMusicTopHits } from './music-search.server';
export { listAlbumsFiltered } from './music-albums-filtered.server';
export type { SearchTrackResult, MusicSearchResult } from './music-search.server';

export type { MusicSearchHit };

export const listLatestAlbums = cache(async (limit = 24): Promise<AlbumCardWithArtist[]> => {
  const client = await getServerClient();
  const { data } = await client
    .from('music_albums')
    .select(ALBUM_CARD_FIELDS)
    .order('created_at', { ascending: false })
    .limit(limit)
    .overrideTypes<AlbumCardWithArtist[], { merge: false }>();
  return data ?? [];
});

export interface AlbumsPage {
  albums: AlbumCardWithArtist[];
  total: number;
  /** Requested page clamped to [1, pageCount]. */
  page: number;
  pageCount: number;
}

export const listAlbumsPage = cache(
  async (requestedPage: number, pageSize = 24): Promise<AlbumsPage> => {
    const client = await getServerClient();
    const { count } = await client
      .from('music_albums')
      .select('id', { count: 'exact', head: true });
    const total = count ?? 0;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1;
    const page = Math.min(Math.max(1, safePage), pageCount);
    const from = (page - 1) * pageSize;
    const { data } = await client
      .from('music_albums')
      .select(ALBUM_CARD_FIELDS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize - 1)
      .overrideTypes<AlbumCardWithArtist[], { merge: false }>();
    return { albums: data ?? [], total, page, pageCount };
  },
);

type AlbumDetailsRow = Omit<AlbumWithDetails, 'artist'> & { artist: AlbumWithDetails['artist'] | null };

export const getAlbumBySlug = cache(async (slug: string): Promise<AlbumWithDetails | null> => {
  const client = await getServerClient();
  const { data: album } = await client
    .from('music_albums')
    .select(`
      *,
      artist:music_artists(id, name, slug, photo_cf_image_id),
      label:music_labels(id, name, slug),
      tracks:music_tracks(*, credits:music_track_credits(*))
    `)
    .eq('slug', slug)
    .order('side', { referencedTable: 'tracks', ascending: true, nullsFirst: true })
    .order('position', { referencedTable: 'tracks', ascending: true })
    .maybeSingle<AlbumDetailsRow>();
  if (!album) return null;

  return {
    ...album,
    artist: album.artist ?? {
      id: album.artist_id,
      name: 'Desconocido',
      slug: '',
      photo_cf_image_id: null,
    },
  };
});

export const getArtistBySlug = cache(async (slug: string): Promise<ArtistWithDiscography | null> => {
  const client = await getServerClient();
  const { data: artist } = await client
    .from('music_artists')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();
  if (!artist) return null;
  const a = artist as MusicArtistRow;

  const { data: albums } = await client
    .from('music_albums')
    .select('*')
    .eq('artist_id', a.id)
    .order('year', { ascending: true, nullsFirst: false });

  return { ...a, albums: (albums as MusicAlbumRow[] | null) ?? [] };
});

export const getLabelBySlug = cache(async (slug: string): Promise<LabelWithDiscography | null> => {
  const client = await getServerClient();
  const { data: label } = await client
    .from('music_labels')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();
  if (!label) return null;
  const l = label as MusicLabelRow;

  const { data: albums } = await client
    .from('music_albums')
    .select('*')
    .eq('label_id', l.id)
    .order('year', { ascending: true, nullsFirst: false });

  return { ...l, albums: (albums as MusicAlbumRow[] | null) ?? [] };
});

export const searchArtists = cache(
  async (q: string, limit = 20): Promise<MusicArtistRow[]> => {
    const trimmed = q.trim();
    if (!trimmed) return [];
    const client = await getServerClient();
    const { data } = await client
      .from('music_artists')
      .select('*')
      .ilike('name', `%${trimmed}%`)
      .limit(limit);
    return (data as MusicArtistRow[] | null) ?? [];
  },
);

export const searchAlbumsByArtist = cache(
  async (artistId: string, q: string, limit = 20): Promise<MusicAlbumRow[]> => {
    const trimmed = q.trim();
    const client = await getServerClient();
    let query = client.from('music_albums').select('*').eq('artist_id', artistId);
    if (trimmed) query = query.ilike('title', `%${trimmed}%`);
    const { data } = await query.limit(limit);
    return (data as MusicAlbumRow[] | null) ?? [];
  },
);

export const searchLabels = cache(async (q: string, limit = 20): Promise<MusicLabelRow[]> => {
  const trimmed = q.trim();
  if (!trimmed) return [];
  const client = await getServerClient();
  const { data } = await client
    .from('music_labels')
    .select('*')
    .ilike('name', `%${trimmed}%`)
    .limit(limit);
  return (data as MusicLabelRow[] | null) ?? [];
});

// ─────────────────────────────────────────────────────────────────────────────
// Platform-admin gate. Reuses the existing `platform_admins` table.

export async function requirePlatformAdmin(): Promise<{
  userId: string;
  client: Awaited<ReturnType<typeof getServerClient>>;
} | null> {
  const client = await getServerClient();
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) return null;
  const { data: admin } = await client
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (!admin) return null;
  return { userId: userData.user.id, client };
}
