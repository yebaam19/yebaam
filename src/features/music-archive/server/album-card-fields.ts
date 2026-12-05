import type { MusicAlbumRow } from '../types/music.types';

export const ALBUM_CARD_FIELDS = 'id,artist_id,title,slug,year,decade,country,cover_cf_image_id,for_trade';

export type AlbumCardRow = Pick<MusicAlbumRow,
  'id' | 'artist_id' | 'title' | 'slug' | 'year' | 'decade' | 'country' | 'cover_cf_image_id' | 'for_trade'
>;
