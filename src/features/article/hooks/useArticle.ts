'use client'

/**
 * useArticle Hook
 *
 * Provides single article fetching functionality
 */

import { useLocalQuery } from '@/lib/hooks/useFetch'
import { Article } from '../interfaces'
import { articleService } from '../services'

interface UseArticleOptions {
  autoFetch?: boolean
}

interface UseArticleReturn {
  article: Article | null
  isLoading: boolean
  error: string | null
  fetchArticle: () => Promise<void>
  refresh: () => Promise<void>
}

export function useArticle(articleId: string, options: UseArticleOptions = {}): UseArticleReturn {
  const { autoFetch = true } = options

  const { data: article = null, isLoading, error, refetch } = useLocalQuery(articleId || null, async () => {
    const result = await articleService.getArticleById(articleId)
    if (!result.success || !result.article) throw new Error(result.error || 'Artículo no encontrado')
    return result.article
  }, { enabled: autoFetch })

  return {
    article,
    isLoading,
    error: error?.message ?? null,
    fetchArticle: refetch,
    refresh: refetch,
  }
}
