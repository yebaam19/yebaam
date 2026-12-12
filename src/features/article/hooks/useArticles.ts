'use client'

/**
 * useArticles Hook
 *
 * Provides article fetching and pagination functionality
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArticleBasic, ArticleFilters, ArticleListResponse } from '../interfaces'
import { useLocalQuery } from '@/lib/hooks/useFetch'
import { articleService } from '../services'

interface UseArticlesOptions {
  initialFilters?: ArticleFilters
  limit?: number
  autoFetch?: boolean
}

interface UseArticlesReturn {
  articles: ArticleBasic[]
  isLoading: boolean
  isLoadingMore: boolean
  error: string | null
  hasMore: boolean
  totalCount: number
  filters: ArticleFilters
  setFilters: (filters: ArticleFilters) => void
  fetchArticles: () => Promise<void>
  loadMore: () => Promise<void>
  refresh: () => Promise<void>
}

export function useArticles(options: UseArticlesOptions = {}): UseArticlesReturn {
  const { initialFilters = {}, limit = 12, autoFetch = true } = options

  const [filters, setFilters] = useState<ArticleFilters>(initialFilters)
  const [extra, setExtra] = useState<{
    base: ArticleListResponse
    articles: ArticleBasic[]
    page: number
    hasMore: boolean
  }>()
  const pending = useRef<AbortController | null>(null)
  const [loadingMore, setLoadingMore] = useState<ArticleListResponse>()
  const [failed, setFailed] = useState<ArticleListResponse>()
  const { data, error, isLoading, refetch } = useLocalQuery(
    JSON.stringify([filters, limit]),
    () => articleService.getArticles({ page: 1, limit, ...filters }),
    { enabled: autoFetch },
  )

  useEffect(() => () => {
    pending.current?.abort()
    pending.current = null
  }, [data, isLoading])

  const current = extra?.base === data ? extra : undefined
  const hasMore = current?.hasMore ?? data?.hasMore ?? true
  const loadMore = useCallback(async () => {
    if (!data || isLoading || pending.current || !hasMore) return
    const controller = new AbortController()
    pending.current = controller
    setLoadingMore(data)
    setFailed(undefined)
    try {
      const page = (current?.page ?? 1) + 1
      const result = await articleService.getArticles({ page, limit, ...filters })
      if (controller.signal.aborted) return
      setExtra({
        base: data,
        articles: [...(current?.articles ?? data.articles), ...result.articles],
        hasMore: result.hasMore,
        page,
      })
    } catch {
      if (!controller.signal.aborted) setFailed(data)
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setLoadingMore(undefined)
      }
    }
  }, [data, isLoading, hasMore, current, filters, limit])

  return {
    articles: current?.articles ?? data?.articles ?? [],
    isLoading,
    isLoadingMore: !!data && loadingMore === data && !isLoading && !error,
    error: error ? 'Error al cargar los artículos'
      : data && failed === data ? 'Error al cargar más artículos' : null,
    hasMore,
    totalCount: data?.totalCount ?? 0,
    filters,
    setFilters,
    fetchArticles: refetch,
    loadMore,
    refresh: refetch,
  }
}
