import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { clearCached, getCached, setCached } from '@/lib/hooks/cacheStore';
import { useFetch, useLocalQuery } from '@/lib/hooks/useFetch';
import { useAsyncAction } from '@/lib/hooks/useAsyncAction';

afterEach(() => {
  cleanup();
  clearCached('slow');
  clearCached('fresh');
});

it('stops reporting a pending request when disabled or switched to a fresh key', async () => {
  const request = Promise.withResolvers<string>();
  const fetcher = vi.fn(() => request.promise);
  setCached('fresh', { data: 'ready', fetchedAt: Date.now() });
  const { result, rerender } = renderHook(({ key, enabled }) =>
    useFetch(key, fetcher, { enabled, staleTime: 60_000 }), {
    initialProps: { key: 'slow', enabled: true },
  });
  expect(result.current.isFetching).toBe(true);
  rerender({ key: 'slow', enabled: false });
  expect(result.current.isFetching).toBe(false);
  rerender({ key: 'fresh', enabled: true });
  expect(result.current).toMatchObject({ data: 'ready', isLoading: false, isFetching: false });
  await act(async () => request.resolve('late'));
  expect(getCached('slow')).toBeUndefined();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('prevents a superseded request from overwriting a manual refresh', async () => {
  const slow = Promise.withResolvers<string>();
  const fetcher = vi.fn(async () => 'new').mockReturnValueOnce(slow.promise);
  const { result } = renderHook(() => useFetch('slow', fetcher));
  await act(async () => result.current.refetch());
  await act(async () => slow.resolve('old'));
  expect(result.current.data).toBe('new');
});

it('cancels a manual refresh when its owner unmounts', async () => {
  const slow = Promise.withResolvers<string>();
  const { result, unmount } = renderHook(() => useFetch('slow', () => slow.promise, { enabled: false }));
  let pending: Promise<void>;
  act(() => { pending = result.current.refetch(); });
  unmount();
  slow.resolve('late');
  await pending!;
  expect(getCached('slow')).toBeUndefined();
});

it('uses the callback belonging to the submitted mutation', async () => {
  const slow = Promise.withResolvers<string>();
  const first = vi.fn();
  const second = vi.fn();
  const { result, rerender } = renderHook(onSuccess =>
    useAsyncAction(() => slow.promise, { onSuccess }), { initialProps: first });
  let pending: Promise<string>;
  act(() => { pending = result.current.run(undefined); });
  rerender(second);
  await act(async () => { slow.resolve('saved'); await pending; });
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
});

it('isolates local results and discards refresh callbacks from an old owner', async () => {
  const slow = Promise.withResolvers<string>();
  const onSuccess = vi.fn();
  const fetcher = vi.fn(async () => 'current').mockReturnValueOnce(slow.promise);
  const { result, rerender } = renderHook((id: string | null) =>
    useLocalQuery(id, fetcher, { onSuccess, enabled: false }), { initialProps: 'first' as string | null });
  expect(fetcher).not.toHaveBeenCalled();
  const oldRefresh = result.current.refetch;
  act(() => { void oldRefresh(); });
  rerender('second');
  await act(async () => result.current.refetch());
  await act(async () => { slow.resolve('old'); await oldRefresh(); });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(onSuccess).toHaveBeenCalledTimes(1);
  expect(result.current.data).toBe('current');
  expect(getCached('second')).toBeUndefined();
  rerender(null);
  expect(result.current.data).toBeUndefined();
});

it('keeps a saved profile when an older read resolves late', async () => {
  const read = Promise.withResolvers<string>();
  const { result } = renderHook(() => useLocalQuery('profile', () => read.promise));
  act(() => { result.current.replace?.('saved'); });
  await act(async () => read.resolve('old'));
  expect(result.current).toMatchObject({ data: 'saved', isLoading: false });
});
