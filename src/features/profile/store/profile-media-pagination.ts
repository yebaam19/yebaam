import { profileService } from '../services/profile.service'
import type { ProfileSlice, ProfileState } from './profile-state'

const dedupeById = <T extends { id: string }>(items: T[]): T[] => {
  const seen = new Map<string, T>()
  for (const item of items) seen.set(item.id, item)
  return Array.from(seen.values())
}

export const createProfilePagination: ProfileSlice<Pick<ProfileState,
  'fetchUserPosts' | 'loadMorePosts' | 'fetchUserPhotos' | 'loadMorePhotos' | 'fetchUserVideos' | 'loadMoreVideos'
>> = (set, get) => {
  let photoRequest = 0
  let videoRequest = 0

  return {
    fetchUserPosts: async (userId: string, reset = false) => {
      // Auto-reset when the requested user differs from the cached one so we
      // don't bleed posts from a previously visited profile, and so React
      // StrictMode's double-invocation can't duplicate page-1 onto itself.
      const effectiveReset = reset || get().postsUserId !== userId
      set({ isLoadingPosts: true, error: null })
      try {
        const cursor = effectiveReset ? null : get().postsCursor
        const response = await profileService.getUserPosts(userId, cursor ?? undefined)

        const merged = effectiveReset
          ? response.items
          : dedupeById([...get().userPosts, ...response.items])

        set({
          userPosts: merged,
          postsUserId: userId,
          hasMorePosts: !!response.nextCursor,
          postsCursor: response.nextCursor,
          isLoadingPosts: false,
        })
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Error al cargar posts'
        set({ error: errorMsg, isLoadingPosts: false })
      }
    },

    loadMorePosts: async () => {
      const currentProfile = get().currentProfile
      if (!currentProfile || !get().hasMorePosts || get().isLoadingPosts) return
      await get().fetchUserPosts(currentProfile.userId)
    },

    // ========================================================================
    // API CALLS - Fotos
    // ========================================================================

    fetchUserPhotos: async (userId: string, reset = false) => {
      const effectiveReset = reset || get().photosUserId !== userId
      if (!effectiveReset && get().isLoadingPhotos) return
      const request = ++photoRequest
      set({
        photosUserId: userId,
        isLoadingPhotos: true,
        error: null,
        ...(effectiveReset && { userPhotos: [], photosCursor: null }),
      })
      try {
        const cursor = effectiveReset ? null : get().photosCursor
        const response = await profileService.getUserPhotos(userId, cursor ?? undefined)
        if (request !== photoRequest || get().photosUserId !== userId) return

        const merged = effectiveReset
          ? response.items
          : dedupeById([...get().userPhotos, ...response.items])

        set({
          userPhotos: merged,
          photosUserId: userId,
          hasMorePhotos: !!response.nextCursor,
          photosCursor: response.nextCursor,
          isLoadingPhotos: false,
        })
      } catch (error) {
        if (request !== photoRequest || get().photosUserId !== userId) return
        const errorMsg = error instanceof Error ? error.message : 'Error al cargar fotos'
        set({ error: errorMsg, isLoadingPhotos: false })
      }
    },

    loadMorePhotos: async () => {
      const currentProfile = get().currentProfile
      if (!currentProfile || !get().hasMorePhotos || get().isLoadingPhotos) return
      await get().fetchUserPhotos(currentProfile.userId)
    },

    // ========================================================================
    // API CALLS - Videos
    // ========================================================================

    fetchUserVideos: async (userId: string, reset = false) => {
      const effectiveReset = reset || get().videosUserId !== userId
      if (!effectiveReset && get().isLoadingVideos) return
      const request = ++videoRequest
      set({
        videosUserId: userId,
        isLoadingVideos: true,
        error: null,
        ...(effectiveReset && { userVideos: [], videosCursor: null }),
      })
      try {
        const cursor = effectiveReset ? null : get().videosCursor
        const response = await profileService.getUserVideos(userId, cursor ?? undefined)
        if (request !== videoRequest || get().videosUserId !== userId) return

        const merged = effectiveReset
          ? response.items
          : dedupeById([...get().userVideos, ...response.items])

        set({
          userVideos: merged,
          videosUserId: userId,
          hasMoreVideos: !!response.nextCursor,
          videosCursor: response.nextCursor,
          isLoadingVideos: false,
        })
      } catch (error) {
        if (request !== videoRequest || get().videosUserId !== userId) return
        const errorMsg = error instanceof Error ? error.message : 'Error al cargar videos'
        set({ error: errorMsg, isLoadingVideos: false })
      }
    },

    loadMoreVideos: async () => {
      const currentProfile = get().currentProfile
      if (!currentProfile || !get().hasMoreVideos || get().isLoadingVideos) return
      await get().fetchUserVideos(currentProfile.userId)
    },
  }
}
