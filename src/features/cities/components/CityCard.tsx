import Image from 'next/image'
import Link from 'next/link'
import { UserGroupIcon } from '@/components/icons/heroicons-shim'
import { CityBasic } from '../interfaces/city.interfaces'

interface CityCardProps {
  city: CityBasic
  exploreLabel: string
}

function formatFollowers(n: number): string {
  if (n < 1000) return `${n}`
  if (n < 1_000_000) {
    const v = n / 1000
    return `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}K`
  }
  const v = n / 1_000_000
  return `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}M`
}

export function CityCard({ city, exploreLabel }: CityCardProps) {
  const followers = formatFollowers(city.stats.followerCount)

  return (
    <Link
      href={`/cities/${city.slug}`}
      aria-label={`${exploreLabel} ${city.name}, ${city.country.name}`}
      className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-neutral-200 ring-1 ring-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 dark:bg-neutral-800 dark:ring-white/5"
    >
      {city.coverImageUrl ? (
        <Image
          src={city.coverImageUrl}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-neutral-300 via-neutral-400 to-neutral-500 dark:from-neutral-700 dark:to-neutral-900" />
      )}

      <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <h3 className="text-lg font-semibold leading-tight wrap-anywhere">{city.name}</h3>
        <div className="mt-1 flex items-center justify-between gap-2 text-sm">
          <span>{city.country.name}</span>
          {city.stats.followerCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs">
              <UserGroupIcon className="size-4" aria-hidden />
              {followers}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
