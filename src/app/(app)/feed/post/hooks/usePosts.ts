'use client';

import { useAuthStore } from '@/features/auth/store/auth.store';
import { useCallback } from 'react';
import { postService } from '../services/post.service';
import type { Post, UpdatePostDTO } from '../interfaces/post.interfaces';
import { useFetch } from '@/lib/hooks/useFetch';
import { useAsyncAction } from '@/lib/hooks/useAsyncAction';
import { invalidate } from '@/lib/hooks/cacheStore';
import { prependCachedPost, removeCachedPost, replaceCachedPost } from '../stores/post-cache';

export function usePost(postId: string, options?: { enabled?: boolean }) {
  const enabled = (options?.enabled ?? true) && Boolean(postId);
  return useFetch<Post>(
    ['posts', postId],
    () => postService.getById(postId),
    { enabled, staleTime: 30_000 }
  );
}

export function usePosts(options?: { enabled?: boolean }) {
  return useFetch<Post[]>(
    ['posts', 'timeline'],
    () => postService.getAll({ limit: 20 }),
    { enabled: options?.enabled ?? true, staleTime: 30_000 }
  );
}

export function useSuggestedPosts(options?: { enabled?: boolean }) {
  const viewerId = useAuthStore(state => state.user?.id);
  return useFetch<Post[]>(
    ['posts', 'suggestions', viewerId],
    () => postService.getSuggestedPosts({ limit: 10 }),
    { enabled: Boolean(viewerId) && (options?.enabled ?? true), staleTime: 60_000 }
  );
}

/**
 * Posts wall for one business — same cache-store mechanism as `usePosts()`.
 * `createPost` (mutations.slice.ts) mirrors new business posts into this same
 * cache entry, so any component using this hook re-renders immediately,
 * with no extra wiring on the caller's side.
 */
export function useBusinessPosts(businessId: string, options?: { enabled?: boolean }) {
  return useFetch<Post[]>(
    ['posts', 'business', businessId],
    () => postService.getBusinessPosts(businessId, { limit: 20 }),
    { enabled: (options?.enabled ?? true) && Boolean(businessId), staleTime: 15_000 }
  );
}

export function useUpdatePost() {
  return useAsyncAction(
    async ({ postId, data }: { postId: string; data: UpdatePostDTO }) => {
      const viewer = useAuthStore.getState().user?.id;
      const updated = await postService.update(postId, data);
      if (viewer && viewer === useAuthStore.getState().user?.id) replaceCachedPost(updated);
      return updated;
    },
  );
}

export function useInvalidatePosts() {
  return useCallback(() => invalidate('posts'), []);
}

export function useAddPostToCache() {
  return prependCachedPost;
}

export function useRemovePostFromCache() {
  return useCallback((id: string) => removeCachedPost(id), []);
}

export function useUpdatePostInCache() {
  return replaceCachedPost;
}
