/**
 * Profile Hooks
 *
 * Custom hooks para usar el ProfileStore
 * Estos hooks facilitan el acceso al estado y acciones del store de perfil
 */

import { useEffect } from 'react'
import { useLocalQuery } from '@/lib/hooks/useFetch'
import { profileService } from '../services/profile.service'
import { useShallow } from 'zustand/react/shallow'
import { useProfileStore } from '../store/profile.store'
import { profileMapKey } from '../store/profile-map-key'

/**
 * Hook para obtener el perfil actual
 */
export const useCurrentProfile = () => {
  return useProfileStore(
    useShallow((state) => ({
      profile: state.currentProfile,
      isLoading: state.isLoading,
      error: state.error,
    }))
  )
}

/**
 * Hook para acciones de perfil
 */
export const useProfileActions = () => {
  return useProfileStore(
    useShallow((state) => ({
      fetchProfileByUsername: state.fetchProfileByUsername,
      fetchMyProfile: state.fetchMyProfile,
      updateProfile: state.updateProfile,
      updatePersonalInfo: state.updatePersonalInfo,
      updateSocialLinks: state.updateSocialLinks,
      updateInterests: state.updateInterests,
      uploadImage: state.uploadImage,
      clearError: state.clearError,
      reset: state.reset,
    }))
  )
}

/**
 * Hook para posts del usuario
 */
export const useUserPosts = () => {
  return useProfileStore(
    useShallow((state) => ({
      posts: state.userPosts,
      isLoading: state.isLoadingPosts,
      hasMore: state.hasMorePosts,
      fetchUserPosts: state.fetchUserPosts,
      loadMore: state.loadMorePosts,
    }))
  )
}

/**
 * Hook para fotos del usuario
 */
export const useUserPhotos = (userId?: string) => {
  const state = useProfileStore(
    useShallow((state) => ({
      owner: state.photosUserId,
      photos: state.userPhotos,
      isLoading: state.isLoadingPhotos,
      hasMore: state.hasMorePhotos,
      fetchUserPhotos: state.fetchUserPhotos,
      loadMore: state.loadMorePhotos,
    }))
  )
  const { owner, fetchUserPhotos } = state
  useEffect(() => {
    if (userId && owner !== userId) void fetchUserPhotos(userId)
  }, [userId, owner, fetchUserPhotos])
  return userId && owner !== userId ? { ...state, photos: [], isLoading: true } : state
}

/**
 * Hook para videos del usuario
 */
export const useUserVideos = (userId?: string) => {
  const state = useProfileStore(
    useShallow((state) => ({
      owner: state.videosUserId,
      videos: state.userVideos,
      isLoading: state.isLoadingVideos,
      hasMore: state.hasMoreVideos,
      fetchUserVideos: state.fetchUserVideos,
      loadMore: state.loadMoreVideos,
    }))
  )
  const { owner, fetchUserVideos } = state
  useEffect(() => {
    if (userId && owner !== userId) void fetchUserVideos(userId)
  }, [userId, owner, fetchUserVideos])
  return userId && owner !== userId ? { ...state, videos: [], isLoading: true } : state
}

/**
 * Hook para obtener perfil por username (con carga automática)
 */
export const useProfile = (username: string) => {
  const key = profileMapKey(username)
  const profile = useProfileStore(state => state.profiles.get(key))
  const { isLoading, error, refetch } = useLocalQuery(
    key && !profile ? key : null,
    signal => profileService.getProfileByUsername(username.trim(), signal),
    {
      onSuccess(result) {
        if (result) useProfileStore.getState().handleProfileUpdated(result)
      },
    },
  )

  useEffect(() => {
    if (profile && useProfileStore.getState().currentProfile !== profile) {
      useProfileStore.setState({ currentProfile: profile })
    }
  }, [profile])

  return { profile, isLoading, error, refetch }
}
