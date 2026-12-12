import { useAuthStore } from '@/features/auth/store/auth.store';
import { cacheKey, clearCached, getCached, setCached } from '@/lib/hooks/cacheStore';
import type { Post } from '../interfaces/post.interfaces';

type List = { data: Post[]; fetchedAt: number };
const timeline = 'posts::timeline';

function businessPostsCacheKey(businessId: string): string {
  return cacheKey('posts', 'business', businessId);
}

// A single mutation cannot certify the freshness or audience of a whole page.
export function prependCachedPost(post: Post) {
  const key = post.businessId ? businessPostsCacheKey(post.businessId) : timeline;
  const record = getCached<List>(key);
  if (!record || record.data.some(item => item.id === post.id)) return;
  setCached(key, { ...record, data: [post, ...record.data] });
}

function patchLists(id: string, replacement?: Post, businessId?: string) {
  const owner = businessId ?? getCached<List>(timeline)?.data.find(item => item.id === id)?.businessId;
  const keys = [timeline];
  const viewer = useAuthStore.getState().user?.id;
  if (viewer) keys.push(cacheKey('posts', 'suggestions', viewer));
  if (owner) keys.push(businessPostsCacheKey(owner));
  for (const key of keys) {
    const record = getCached<List>(key);
    if (!record) continue;
    const index = record.data.findIndex(item => item.id === id);
    if (index < 0) continue;
    const previous = record.data[index];
    const data = record.data.slice();
    if (!replacement) data.splice(index, 1);
    else if (previous.businessId) {
      data[index] = {
        ...replacement,
        businessName: replacement.businessName ?? previous.businessName,
        businessAvatarUrl: replacement.businessAvatarUrl ?? previous.businessAvatarUrl,
        businessSlug: replacement.businessSlug ?? previous.businessSlug,
      };
    } else data[index] = replacement;
    setCached(key, { ...record, data });
  }
}

export function replaceCachedPost(post: Post) {
  setCached(cacheKey('posts', post.id), { data: post, fetchedAt: Date.now() });
  patchLists(post.id, post, post.businessId);
}

export function removeCachedPost(id: string, businessId?: string) {
  const key = cacheKey('posts', id);
  const detail = getCached<{ data: Post }>(key);
  if (detail) clearCached(key);
  patchLists(id, undefined, businessId ?? detail?.data.businessId);
}
