import { revalidatePath } from 'next/cache';

export function revalidateForItem(item: {
  artists: Array<{ slug: string }>;
  albums: Array<{ slug: string }>;
  clubs: Array<{ slug: string }>;
}) {
  revalidateMusicMediaBase();
  for (const a of item.artists) revalidatePath(`/musica/artistas/${a.slug}`);
  for (const a of item.albums) revalidatePath(`/musica/albumes/${a.slug}`);
  for (const c of item.clubs) {
    revalidatePath(`/musica/clubes/${c.slug}`);
    revalidatePath(`/musica/clubes/${c.slug}/galeria`);
  }
}

export function revalidateMusicMediaBase() {
  revalidatePath('/musica');
  revalidatePath('/admin/music');
}
