import type { ReactNode } from 'react'
import type { ProfileLink } from '../config/features.config'

const pine = '#075337'
const green = '#119358'
const mint = '#a2e2b5'
const gold = '#f7aa00'
const cream = '#ffefbf'

const illustrations = {
  professional: (
    <>
      <rect x="23" y="10" width="18" height="15" rx="4" fill="none" stroke={pine} strokeWidth="5" />
      <rect x="5" y="18" width="54" height="37" rx="6" fill={pine} />
      <path d="M5 24a6 6 0 0 1 6-6h42a6 6 0 0 1 6 6v9L32 40 5 33z" fill={green} />
      <path d="M5 32l27 7 27-7" stroke={mint} strokeWidth="2" fill="none" />
      <rect x="26" y="33" width="12" height="12" rx="3" fill={gold} />
      <path d="M30 37h4" stroke={cream} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  businesses: (
    <>
      <path d="M9 25h46v31H9z" fill={pine} />
      <path d="M15 33h17v14H15zM38 33h11v23H38z" fill={mint} />
      <path d="M15 42l9-9h7L17 47h-2z" fill="white" fillOpacity=".7" />
      <path d="M5 23l6-13h42l6 13v2a6.75 6.75 0 0 1-13.5 0A6.75 6.75 0 0 1 32 25a6.75 6.75 0 0 1-13.5 0A6.75 6.75 0 0 1 5 25z" fill={gold} />
      <path d="M18.5 23L22 10h10v15a6.75 6.75 0 0 1-13.5 0zm27 0L43 10h10l6 13v2a6.75 6.75 0 0 1-13.5 0z" fill={cream} />
    </>
  ),
  clubs: (
    <g transform="rotate(-10 32 32)">
      <path d="M13 11v45" fill="none" stroke={pine} strokeWidth="4" strokeLinecap="round" />
      <path d="M15 12h44L48 26l11 14H15z" fill={green} />
      <path d="M41 12h18L48 26l11 14H41l9-14z" fill={pine} />
      <path d="M31 16l3 6.5 7 1-5 5 1 7-6-3.4-6.2 3.4 1.3-7-5.1-5 7-1z" fill={cream} />
      <circle cx="13" cy="8" r="4" fill={gold} />
    </g>
  ),
  communities: (
    <>
      <path d="M32 24h16a12 12 0 0 1 12 12v3a12 12 0 0 1-7 11v8l-12-7h-9a12 12 0 0 1-12-12v-3a12 12 0 0 1 12-12" fill={gold} />
      <path d="M19 8h13a15 15 0 0 1 15 15v2a15 15 0 0 1-15 15h-8L11 48V38a15 15 0 0 1-7-13v-2A15 15 0 0 1 19 8" fill={green} />
      <path d="M20 39a15 15 0 0 1 15-15h12v1a15 15 0 0 1-15 15h-8l-4 2.5z" fill={pine} />
      {[16, 25, 34].map(x => <circle key={x} cx={x} cy="24" r="2.5" fill="white" />)}
    </>
  ),
  families: (
    <>
      <circle cx="19" cy="30" r="14" fill={mint} />
      <circle cx="45" cy="30" r="14" fill={green} />
      <circle cx="32" cy="21" r="16" fill={pine} />
      <path d="M32 56V34m0 12L19 33m13 13 13-13M24 56h16" fill="none" stroke={pine} strokeWidth="4" strokeLinecap="round" />
      <path d="M32 30l-7-7c-5-5 2-12 7-6 5-6 12 1 7 6z" fill={gold} />
    </>
  ),
  blogs: (
    <>
      <rect x="10" y="9" width="36" height="47" rx="4" fill={pine} />
      <path d="M16 9h25a5 5 0 0 1 5 5v36H16z" fill={mint} />
      <path d="M23 20h15M23 27h10" fill="none" stroke={green} strokeWidth="3" strokeLinecap="round" />
      <g transform="rotate(36 45 34)">
        <rect x="40" y="11" width="10" height="36" rx="2" fill={gold} />
        <path d="M40 18h10v4H40zm0 28h10l-5 11z" fill={cream} />
        <path d="M43 52h4l-2 5z" fill={pine} />
      </g>
    </>
  ),
  directory: (
    <>
      <path d="M5 23l18-6 18 6 18-6v33l-18 6-18-6-18 6z" fill={mint} />
      <path d="M23 17l18 6v33l-18-6z" fill={green} />
      <path d="M5 45l18-9 18 10 18-10" fill="none" stroke={cream} strokeWidth="4" />
      <path d="M32 40c-4-5-14-14-14-22a14 14 0 0 1 28 0c0 8-10 17-14 22" fill={pine} />
      <circle cx="32" cy="18" r="6" fill={gold} />
    </>
  ),
  music: (
    <>
      <circle cx="38" cy="32" r="23" fill="#182b28" />
      <path d="M43 15a18 18 0 0 1 12 12M43 20a13 13 0 0 1 7 7" fill="none" stroke={mint} strokeOpacity=".65" strokeWidth="2" strokeLinecap="round" />
      <circle cx="38" cy="32" r="9" fill={gold} />
      <circle cx="38" cy="32" r="2.5" fill={pine} />
      <path d="M4 8h26v48H4z" fill={green} />
      <path d="M4 8a26 26 0 0 1 26 26v22H4z" fill={mint} />
      <path d="M4 26a26 26 0 0 1 26 26v4H4z" fill={pine} />
      <circle cx="13" cy="46" r="4" fill={gold} />
    </>
  ),
} satisfies Record<ProfileLink['id'], ReactNode>

export function SpaceIcon({ id }: { id: ProfileLink['id'] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="size-11 shrink-0 @2xl:size-14">
      {illustrations[id]}
    </svg>
  )
}
