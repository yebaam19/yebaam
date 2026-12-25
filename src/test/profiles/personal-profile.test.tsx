import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { copyToClipboard } from '@/lib/clipboard'
import { getUserDisplayName } from '@/lib/user-helpers'
import UserProfile from '@/features/profile/components/profile/UserProfile'
import ProfileTabsNav, { isValidTab } from '@/app/(app)/[username]/_components/ProfileTabsNav'
import type { UserProfile as Profile } from '@/features/profile/interfaces/profile.interfaces'
import nav from '../../../messages/es/nav.json'
import profile from '../../../messages/es/profile.json'
import common from '../../../messages/es/common.json'

vi.mock('next/navigation', () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/clipboard', () => ({ copyToClipboard: vi.fn().mockResolvedValue(true) }))
vi.mock('@/features/friendships/store/friendships.store', () => ({
  useFriendshipsStore: (select: (value: object) => unknown) => select({
    getFriendshipStatus: () => 'friends', friends: [],
  }),
}))
vi.mock('@/features/friendships/components/FriendButton', () => ({ FriendButton: () => null }))
vi.mock('@/features/profile/components/profile/PendingBadgeBanner', () => ({ PendingBadgeBanner: () => null }))
vi.mock('@/features/profile/components/profile/InsigniaList', () => ({
  findPioneerInsignia: () => null, InsigniaList: () => null,
}))
vi.mock('@/features/profile/components/dialogs/EditProfileDialog', () => ({
  default: ({ onOpenChange }: { onOpenChange: (open: boolean) => void }) => (
    <div role="dialog" aria-label="General"><button onClick={() => onOpenChange(false)}>Cerrar</button></div>
  ),
}))
vi.mock('@/features/profile/components/dialogs/InterestsDialog', () => ({
  default: () => <div role="dialog" aria-label="Intereses" />,
}))

const user: Profile = {
  id: 'profile', userId: 'member', username: 'ana.lopez', firstName: ' Ana ', lastName: 'López',
  secondName: 'ana', displayName: 'Ana', createdAt: new Date(), updatedAt: new Date(),
}

function view(viewer = user.userId, customActions?: React.ReactNode) {
  const tab = new URLSearchParams(window.location.search).get('tab')
  return render(
    <NextIntlClientProvider locale="es" timeZone="UTC" messages={{ nav, profile, common }}>
      <UserProfile user={user} loggedInUserId={viewer} customActions={customActions} />
      <ProfileTabsNav activeTab={isValidTab(tab) ? tab : 'publicaciones'} />
    </NextIntlClientProvider>,
  )
}

describe('Personal profile', () => {
  beforeEach(() => window.history.replaceState(null, '', '/ana.lopez'))

  it('shows a repeated given name once in the profile and account navigation', () => {
    expect(getUserDisplayName(user)).toBe('Ana López')
    expect(user.secondName).toBe('ana')
  })

  it('preserves distinct given names, matching surnames and name fallbacks', () => {
    expect(getUserDisplayName({ ...user, secondName: 'Elena', secondLastName: 'López' })).toBe('Ana Elena López López')
    expect(getUserDisplayName({ secondName: 'Elena' })).toBe('Elena')
    expect(getUserDisplayName({ displayName: 'Ana', username: 'ana.lopez' })).toBe('Ana')
    expect(getUserDisplayName({ username: 'ana.lopez' })).toBe('ana.lopez')
  })

  it('uses the real name and opens the owner editor from the profile directory', async () => {
    window.history.replaceState(null, '', '/ana.lopez?edit=profile&tab=general&from=hub#top')
    view()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ana López')
    expect(await screen.findByRole('dialog', { name: 'General' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(window.location.search).toBe('?from=hub'))
    expect(window.location.hash).toBe('#top')
  })

  it('opens the interests editor from profile progress', async () => {
    window.history.replaceState(null, '', '/ana.lopez?edit=profile&tab=interests')
    view()
    expect(await screen.findByRole('dialog', { name: 'Intereses' })).toBeVisible()
  })

  it('copies only the canonical profile URL even inside a section', () => {
    window.history.replaceState(null, '', '/ana.lopez?tab=fotos&from=hub#recent')
    view()
    fireEvent.click(screen.getByRole('button', { name: nav.copyLink }))
    expect(copyToClipboard).toHaveBeenCalledWith(`${window.location.origin}/ana.lopez`)
    expect(screen.getByRole('button', { name: common.editCover })).toBeEnabled()
  })

  it('never exposes the editor or private professional actions to a visitor', () => {
    window.history.replaceState(null, '', '/ana.lopez?edit=profile&tab=general')
    view('visitor')
    expect(screen.queryByRole('button', { name: profile.actions.editProfile })).toBeNull()
    expect(screen.queryByRole('button', { name: common.editCover })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText(profile.actions.createProfessionalProfile)).toBeNull()
    expect(screen.getByRole('link', { name: profile.actions.message })).toHaveAttribute('href', '/chat/member')
  })

  it('retains custom friendship actions without unrelated controls', () => {
    view('visitor', <button>Aceptar solicitud</button>)
    expect(screen.getByRole('button', { name: 'Aceptar solicitud' })).toBeEnabled()
    expect(screen.queryByRole('link', { name: profile.actions.message })).toBeNull()
  })

  it('offers all seven destinations and preserves other parameters without opening edit again', () => {
    window.history.replaceState(null, '', '/ana.lopez?from=feed&tab=fotos&edit=profile')
    view('visitor')
    const menu = screen.getByRole('navigation', { name: nav.sections.perfil })
    expect(menu.querySelectorAll('a')).toHaveLength(7)
    expect(menu.querySelector('[aria-current="page"]')).toHaveTextContent(profile.tabs.fotos)
    expect(screen.getByRole('link', { name: profile.tabs.acercaDe })).toHaveAttribute('href', '/ana.lopez?from=feed&tab=acerca-de')
    expect(screen.getByRole('link', { name: profile.tabs.publicaciones })).toHaveAttribute('href', '/ana.lopez?from=feed')
  })

  it('keeps posts selected for an unknown tab', () => {
    window.history.replaceState(null, '', '/ana.lopez?tab=constructor')
    view()
    expect(screen.getByRole('link', { name: profile.tabs.publicaciones })).toHaveAttribute('aria-current', 'page')
  })
})
