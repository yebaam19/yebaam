import { useEffect, useMemo, useState } from 'react';
import { useFriendshipsStore } from '@/features/friendships/store/friendships.store';
import { supabase } from '@/utils/supabase/client';
import type { SearchResult } from './UserRow';

type ProfileRow = {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
};

export function useMessageSearch(query: string, currentUserId: string | null) {
  const friends = useFriendshipsStore(state => state.friends);
  const debouncedQuery = query.trim();
  const [result, setResult] = useState<{ viewer: string | null; term: string; rows: SearchResult[] } | null>(null);
  const friendResults = useMemo<SearchResult[]>(
    () =>
      friends.map((f) => ({
        id: f.friendId,
        username: f.username ?? '',
        firstName: f.firstName ?? '',
        lastName: f.lastName ?? '',
        avatar: f.avatar,
        isFriend: true,
      })),
    [friends],
  );

  const filteredFriends = useMemo<SearchResult[]>(() => {
    if (!debouncedQuery) return friendResults;
    const needle = debouncedQuery.toLowerCase();
    return friendResults.filter((f) => {
      const name = `${f.firstName} ${f.lastName}`.toLowerCase();
      return name.includes(needle) || f.username.toLowerCase().includes(needle);
    });
  }, [friendResults, debouncedQuery]);

  useEffect(() => {
    if (debouncedQuery.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, first_name, last_name, avatar_url')
        .or(`username.ilike.%${debouncedQuery}%,first_name.ilike.%${debouncedQuery}%,last_name.ilike.%${debouncedQuery}%`)
        .limit(10).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      const rows = error ? [] : (data ?? []).map((row: ProfileRow) => ({
        id: row.id,
        username: row.username ?? '',
        firstName: row.first_name ?? '',
        lastName: row.last_name ?? '',
        avatar: row.avatar_url ?? undefined,
        isFriend: false,
      }));
      setResult({ viewer: currentUserId, term: debouncedQuery, rows });
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [debouncedQuery, currentUserId]);

  const friendIds = new Set(friendResults.map(friend => friend.id));
  const matches = result?.term === debouncedQuery && result.viewer === currentUserId;
  const remoteResults = matches ? result.rows.filter(row => row.id !== currentUserId && !friendIds.has(row.id)) : [];
  return { filteredFriends, remoteResults, debouncedQuery, isSearching: debouncedQuery.length >= 2 && !matches };
}
