'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useCommittedRef } from './useCommittedRef';
import { cacheKey, getCached, getVersion, setCached, subscribe } from './cacheStore';

interface UseFetchOptions<T> {
  /** Skip the fetch entirely when false. */
  enabled?: boolean;
  /** Initial value while loading. */
  initialData?: T | null;
  /** Called when the fetch resolves successfully. */
  onSuccess?: (data: T) => void;
  /** Called when the fetch errors. */
  onError?: (error: Error) => void;
  /** How long (ms) a cached value is considered fresh; while fresh the fetcher is skipped. */
  staleTime?: number;
}

interface UseFetchResult<T> {
  data: T | null;
  error: Error | null;
  isLoading: boolean;
  /** Alias of `isLoading` for callers migrating off TanStack. */
  isPending: boolean;
  isFetching: boolean;
  isSuccess: boolean;
  isError: boolean;
  refetch: () => Promise<void>;
}

type CachedRecord<T> = {
  data: T;
  fetchedAt: number;
};

type FetchStatus<T> = { pending: boolean; error: Error | null; data?: T };
type Handlers<T> = Pick<UseFetchOptions<T>, 'onSuccess' | 'onError'> & {
  fetcher: (signal: AbortSignal) => Promise<T>;
};

function createRequest<T>(key: string | null, handlers: { current: Handlers<T> }) {
  let active: AbortController | null = null;
  let status: FetchStatus<T> = { pending: false, error: null };
  const listeners = new Set<() => void>();
  function publish(pending: boolean, error: Error | null = null, data = status.data) {
    status = { pending, error, data };
    for (const listener of listeners) listener();
  }

  async function run() {
    if (!listeners.size) return;
    active?.abort();
    const controller = new AbortController();
    active = controller;
    const { signal } = controller;
    const { fetcher, onSuccess, onError } = handlers.current;
    publish(true);
    try {
      const result = await fetcher(signal);
      if (signal.aborted) return;
      if (key !== null) setCached<CachedRecord<T>>(key, { data: result, fetchedAt: Date.now() });
      onSuccess?.(result);
      if (!signal.aborted) publish(false, null, key === null ? result : undefined);
    } catch (cause) {
      if (signal.aborted) return;
      const error = cause instanceof Error ? cause : new Error(String(cause));
      publish(false, error);
      onError?.(error);
    } finally {
      if (active === controller) active = null;
    }
  }

  return {
    run,
    replace(data: T) {
      if (!listeners.size) return;
      active?.abort();
      active = null;
      publish(false, null, data);
    },
    snapshot: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    cancel() {
      active?.abort();
      active = null;
      if (status.pending || status.error) publish(false);
    },
  };
}

/** Private reads live only for the current resource and component instance. */
export function useLocalQuery<T>(
  id: string | null,
  fetcher: Handlers<T>['fetcher'],
  options: Pick<UseFetchOptions<T>, 'onSuccess' | 'onError' | 'enabled'> = {},
) {
  const { enabled = true, ...handlers } = options;
  const latest = useCommittedRef({ fetcher, ...handlers });
  const request = useMemo(() => id === null ? null : createRequest(null, latest), [id, latest]);
  const status = useSyncExternalStore(
    request?.subscribe ?? subscribeDisabled,
    request?.snapshot ?? emptySnapshot,
    emptySnapshot,
  );
  useEffect(() => {
    if (!request) return;
    if (enabled) void request.run();
    return request.cancel;
  }, [request, enabled]);
  return {
    data: status?.data,
    error: status?.error ?? null,
    isLoading: !!request && (status?.pending || (enabled && status?.data === undefined && !status?.error)),
    refetch: request?.run ?? disabledRefetch,
    replace: request?.replace,
  };
}

const disabledRefetch = async () => {};
const subscribeDisabled = () => () => {};
const emptySnapshot = () => undefined;

/**
 * Native React data-fetching hook backed by a tiny module-level cache.
 * Replaces TanStack `useQuery` for our Next.js + Supabase stack.
 *
 * - Reads/writes go through `cacheStore` so multiple components hitting the
 *   same key share data and invalidations propagate.
 * - Refetches when `key` or `enabled` changes (in-flight requests cancelled).
 * - `staleTime` lets you skip the fetch when the cache is recent enough.
 *
 * Pass an array key (`['posts', id]`) for compound keys — it's flattened with
 * `cacheKey()` so the same logical entry shares cache regardless of caller.
 */
export function useFetch<T>(
  key: string | readonly (string | number | boolean | null | undefined)[],
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: UseFetchOptions<T> = {}
): UseFetchResult<T> {
  const { enabled = true, initialData = null, onSuccess, onError, staleTime = 0 } = options;
  const flatKey = Array.isArray(key) ? cacheKey(...key) : String(key);

  const cached = useSyncExternalStore(
    (listener) => subscribe(flatKey, listener),
    () => getCached<CachedRecord<T>>(flatKey),
    () => undefined
  );

  // `invalidate()` sube este contador. Va en las deps del efecto de abajo: es lo
  // único que hace que un hook YA MONTADO vuelva a pedir (flatKey y enabled no
  // cambian en una invalidación).
  const version = useSyncExternalStore(
    (listener) => subscribe(flatKey, listener),
    () => getVersion(flatKey),
    () => 0
  );

  const latest = useCommittedRef({ fetcher, onSuccess, onError });
  const request = useMemo(() => createRequest(flatKey, latest), [flatKey, latest]);
  const { pending: isFetching, error } = useSyncExternalStore(
    request.subscribe, request.snapshot, request.snapshot
  );

  useEffect(() => {
    // Hydration can seed the live cache after the server snapshot was read.
    const live = getCached<CachedRecord<T>>(flatKey);
    const fresh = live && staleTime > 0 && Date.now() - live.fetchedAt < staleTime;
    if (enabled && !fresh) void request.run();
    return request.cancel;
  }, [enabled, flatKey, request, staleTime, version]);

  const isLoading = !cached && !error && (enabled || isFetching);
  const data = cached?.data ?? initialData;
  return {
    data,
    error,
    isLoading,
    isPending: isLoading,
    isFetching,
    isSuccess: data !== null && error === null && !isLoading,
    isError: error !== null,
    refetch: request.run,
  };
}
