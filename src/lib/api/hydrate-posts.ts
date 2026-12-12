import 'server-only';
import type { getServerClient } from '@/utils/supabase/server';
import { loadMyReactions, loadProfilesForPosts, mapPost, type PostRow } from './posts';

export async function hydratePosts(
  client: Awaited<ReturnType<typeof getServerClient>>,
  userId: string | null,
  rows: PostRow[],
) {
  const [profiles, reactions] = await Promise.all([
    loadProfilesForPosts(client, rows),
    loadMyReactions(client, rows.map((row) => row.id), userId),
  ]);
  return {
    data: rows.map((row) => mapPost(row, profiles, reactions?.get(row.id) ?? null)),
    reactionsLoaded: reactions !== null,
  };
}
