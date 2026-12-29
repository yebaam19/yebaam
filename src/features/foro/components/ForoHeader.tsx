import Link from 'next/link'
import type { Route } from 'next'

interface Props {
  title: string
  subtitle?: string
  crumbs?: { href: string; label: string }[]
  action?: React.ReactNode
}

export default function ForoHeader({ title, subtitle, crumbs, action }: Props) {
  return (
    <header className="space-y-4">
      {crumbs && crumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500 dark:text-neutral-400"
        >
          {crumbs.map((c, i) => (
            <span key={c.href} className="flex min-w-0 max-w-full items-center gap-x-1.5">
              <Link href={c.href as Route} className="truncate hover:text-primary-700 dark:hover:text-primary-400">
                {c.label}
              </Link>
              {i < crumbs.length - 1 && <span aria-hidden>›</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:gap-5">
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-bold tracking-tight wrap-anywhere text-neutral-900 sm:text-3xl dark:text-neutral-50">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 max-w-2xl wrap-anywhere text-sm text-neutral-600 dark:text-neutral-400">
              {subtitle}
            </p>
          )}
        </div>
        {action && (
          <div className="w-full sm:w-auto sm:max-w-[45%]">{action}</div>
        )}
      </div>
    </header>
  )
}
