import Link from 'next/link'
import { ArrowRight, MessageCircle, PlayCircle, ThumbsUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { scopeLabels } from '../lib/scope-labels'
import { newsCoverUrl } from '../server/news.server'
import type { NewsArticle } from '../types'

const publicationDate = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
})

export function NewsCard({ article, priority = false }: { article: NewsArticle; priority?: boolean }) {
  const cover = newsCoverUrl(article.coverCfImageId)
  const href = `/noticias/${article.slug}` as const

  return (
    <article className="@container min-w-0">
      <Link href={href} aria-label={article.isSponsored ? `#Publicidad · ${article.title}` : article.title}
        className={cn('group grid items-center gap-4 rounded-xl wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-800 dark:focus-visible:outline-primary-300',
          priority && cover && '@3xl:grid-cols-[1.45fr_1fr] @3xl:gap-8 @5xl:gap-10')}>
        {cover && (
          <div className={cn('overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-800',
            priority ? 'aspect-3/2' : 'aspect-video')}>
            <img src={cover} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'}
              className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.02]" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className={cn('text-balance font-bold tracking-tight text-neutral-950 group-hover:text-primary-800 dark:text-white dark:group-hover:text-primary-300',
            priority ? 'text-3xl/9 @4xl:text-4xl/10 @5xl:text-[2.5rem]/[1.12]' : 'text-xl leading-tight')}>
            {article.title}
          </h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-neutral-600 dark:text-neutral-300">
            <span className="font-semibold text-primary-800 dark:text-primary-300">{article.section.name}</span>
            <span>{scopeLabels[article.scope]}</span>
            {article.videoStreamUid && <span className="inline-flex items-center gap-1"><PlayCircle size={15} aria-hidden /> Video</span>}
            {article.isSponsored && <strong className="text-secondary-900 dark:text-secondary-200">#Publicidad</strong>}
          </p>
          {article.excerpt && (
            <p className={cn('max-w-prose text-pretty text-neutral-700 dark:text-neutral-300',
              priority ? 'mt-4 line-clamp-4 text-base/7 @4xl:text-lg/7' : 'mt-2 line-clamp-3 text-sm/6')}>
              {article.excerpt}
            </p>
          )}
          <div className={cn('text-sm leading-6 text-neutral-600 dark:text-neutral-400', priority ? 'mt-5' : 'mt-3')}>
            <p>Por <span className="font-medium text-neutral-900 dark:text-neutral-100">{article.author.name}</span></p>
            <p className="text-xs">{article.source.name} · <time dateTime={article.publishedAt}>{publicationDate.format(new Date(article.publishedAt))}</time></p>
          </div>
          <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-600 dark:text-neutral-300',
            priority ? 'mt-6 border-t border-neutral-200 pt-4 dark:border-neutral-800' : 'mt-3')}>
            {priority && (
              <span className="mr-auto flex items-center gap-2 font-semibold text-primary-800 group-hover:underline dark:text-primary-300">
                Leer noticia <ArrowRight size={17} aria-hidden />
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <ThumbsUp size={16} aria-hidden /> {article.reactionCount}<span className="sr-only"> reacciones</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle size={16} aria-hidden /> {article.commentCount}<span className="sr-only"> comentarios</span>
            </span>
          </div>
        </div>
      </Link>
    </article>
  )
}
