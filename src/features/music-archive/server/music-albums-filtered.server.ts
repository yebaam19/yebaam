import 'server-only';
import { cache } from 'react';
import { ALBUM_CARD_FIELDS, type AlbumCardWithArtist } from './album-card-fields';
import { getServerClient } from '@/utils/supabase/server';
import { listMusicClubs } from './clubs/metadata.server';

/** Genre-filtered albums reuse the club list already needed by /musica.
 * This avoids a genre lookup and a second club lookup on every filtered view. */
export const listAlbumsFiltered = cache(async (opts: {
  decade?: number;
  country?: string;
  forTrade?: boolean;
  genreSlug?: string;
  condition?: string;
  limit?: number;
}): Promise<AlbumCardWithArtist[]> => {
  const client = await getServerClient();
  const clubIds = opts.genreSlug
    ? (await listMusicClubs()).filter(club => club.genre_slug === opts.genreSlug).map(club => club.id)
    : null;
  if (clubIds?.length === 0) return [];

  // Filter at the database so the pivot row limit cannot truncate the album list.
  const fields = clubIds ? `${ALBUM_CARD_FIELDS},music_album_clubs!inner()` : ALBUM_CARD_FIELDS;
  let query = client.from('music_albums').select(fields);
  if (clubIds) query = query.in('music_album_clubs.club_id', clubIds);
  if (opts.decade !== undefined) query = query.gte('year', opts.decade).lt('year', opts.decade + 10);
  if (opts.country) query = query.eq('country', opts.country);
  if (opts.forTrade) query = query.eq('for_trade', true);
  if (opts.condition) query = query.eq('condition', opts.condition);
  const { data } = await query.order('year', { ascending: true, nullsFirst: false })
    .order('id', { ascending: true })
    .limit(opts.limit ?? 60)
    .overrideTypes<AlbumCardWithArtist[], { merge: false }>();
  return data ?? [];
});
