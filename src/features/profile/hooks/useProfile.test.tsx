import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useProfile, useUserPhotos, useUserVideos } from './useProfile'
import { useProfileStore } from '../store/profile.store'

const service = vi.hoisted(() => ({
  getProfileByUsername: vi.fn(),
  getUserPhotos: vi.fn(),
  getUserVideos: vi.fn(),
}))
vi.mock('../services/profile.service', () => ({ profileService: service }))

beforeEach(() => {
  vi.resetAllMocks()
  useProfileStore.getState().reset()
})

it('starts the next profile without waiting for the previous one and reuses the result', async () => {
  const first = Promise.withResolvers<{ username: string; userId: string }>()
  const second = { username: 'second', userId: 'b' }
  service.getProfileByUsername.mockReturnValueOnce(first.promise).mockResolvedValueOnce(second)
  const hook = renderHook(name => useProfile(name), { initialProps: 'first' })
  expect(hook.result.current.isLoading).toBe(true)
  hook.rerender('second')
  expect(service.getProfileByUsername.mock.calls[0][1].aborted).toBe(true)
  await waitFor(() => expect(hook.result.current.profile).toBe(second))
  await act(async () => first.resolve({ username: 'first', userId: 'a' }))
  expect(useProfileStore.getState().currentProfile).toBe(second)
  act(() => useProfileStore.setState({ isLoading: true }))
  hook.rerender('SECOND')
  expect(hook.result.current.isLoading).toBe(false)
  expect(service.getProfileByUsername).toHaveBeenCalledTimes(2)
  hook.unmount()
  useProfileStore.getState().reset()
  expect(useProfileStore.getState().profiles.size).toBe(0)
})

it('distinguishes load errors from missing profiles and can retry', async () => {
  service.getProfileByUsername.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(null)
  const { result } = renderHook(() => useProfile('first'))
  await waitFor(() => expect(result.current.error?.message).toBe('offline'))
  await act(async () => result.current.refetch())
  expect(result.current).toMatchObject({ error: null, isLoading: false, profile: undefined })
})

it('shares the first photo page and ignores late photos and videos from another profile', async () => {
  const late = Promise.withResolvers<{ items: { id: string }[]; nextCursor: null }>()
  const page = { items: [{ id: 'new' }], nextCursor: null }
  for (const method of [service.getUserPhotos, service.getUserVideos]) {
    method.mockReturnValueOnce(late.promise).mockResolvedValueOnce(page)
  }
  const { result, rerender } = renderHook(id => ({
    sidebar: useUserPhotos(id),
    photos: useUserPhotos(id),
    videos: useUserVideos(id),
  }), { initialProps: 'first' })
  expect(service.getUserPhotos).toHaveBeenCalledTimes(1)
  expect(service.getUserVideos).toHaveBeenCalledTimes(1)
  rerender('second')
  expect(result.current.photos.photos).toEqual([])
  await waitFor(() => expect(result.current.videos.videos).toEqual(page.items))
  await act(async () => late.resolve({ items: [{ id: 'old' }], nextCursor: null }))
  expect(result.current.sidebar.photos).toEqual(page.items)
  expect(result.current.photos.photos).toEqual(page.items)
  expect(result.current.videos.videos).toEqual(page.items)
  expect(service.getUserPhotos).toHaveBeenCalledTimes(2)
})
