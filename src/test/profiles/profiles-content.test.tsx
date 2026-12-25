import { render, screen, within } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfilesContent } from '@/app/(app)/(social)/profiles/components/ProfilesContent'
import { CurrentUserProvider } from '@/features/auth/context/current-user.context'
import en from '../../../messages/en/profiles.json'
import es from '../../../messages/es/profiles.json'

const state = vi.hoisted(() => ({ ready: true, verified: true, music: true }))
vi.mock('@/features/auth/context/auth-context', () => ({
  useAuth: () => ({
    isInitialized: state.ready,
    user: {
      id: 'member', username: 'ana.lopez', firstName: 'Ana', lastName: 'López',
      emailVerified: state.verified,
    },
  }),
}))
vi.mock('@/features/music-archive/hooks/useMusicArchiveAccess', () => ({
  useMusicArchiveAccess: () => state.music,
}))

function renderDirectory(locale: 'en' | 'es' = 'es') {
  const profiles = locale === 'es' ? es : en
  return render(
    <NextIntlClientProvider locale={locale} messages={{ profiles }} timeZone="UTC">
      <CurrentUserProvider user={{ id: 'member', username: 'ana.lopez', displayName: 'Ana López' }}>
        <ProfilesContent />
      </CurrentUserProvider>
    </NextIntlClientProvider>,
  )
}

describe('Perfiles y espacios', () => {
  beforeEach(() => {
    state.ready = true
    state.verified = true
    state.music = true
  })

  it('links the signed-in member to their own profile and general settings', () => {
    renderDirectory()
    expect(screen.getByRole('link', { name: 'Ver el perfil de Ana López' })).toHaveAttribute('href', '/ana.lopez')
    expect(screen.getByRole('link', { name: 'Editar perfil' })).toHaveAttribute('href', '/ana.lopez?edit=profile&tab=general')
  })

  it.each([['es', es], ['en', en]] as const)('shows the same internal destinations in %s', (locale, messages) => {
    renderDirectory(locale)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(messages.title)
    const links = {
      professional: '/professional-profile', businesses: '/feed/mis-negocios',
      clubs: '/clubs', communities: '/comunidades', families: '/familias',
      blogs: '/blogs', directory: '/negocios', music: '/musica',
    }
    for (const [key, href] of Object.entries(links)) {
      const copy = messages.links[key as keyof typeof links]
      const link = screen.getByRole('link', { name: copy.title, description: copy.description })
      expect(link).toHaveAttribute('href', href)
    }
  })

  it('never shows the archive when permission is missing', () => {
    state.music = false
    renderDirectory()
    expect(screen.queryByText(es.links.music.title)).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: es.explore })).getAllByRole('link')).toHaveLength(5)
  })

  it('does not flash an email warning or activate stale links during session checks', () => {
    state.ready = false
    renderDirectory()
    expect(screen.getByText('Ana López')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  it('explains verification once and keeps locked destinations out of the tab order', () => {
    state.verified = false
    renderDirectory()
    expect(screen.getByRole('status')).toHaveTextContent(es.verify.title)
    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
      '/ana.lopez', '/ana.lopez?edit=profile&tab=general',
    ])
  })
})
