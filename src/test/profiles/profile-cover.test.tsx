import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EditProfileDialog from '@/features/profile/components/dialogs/EditProfileDialog'
import type { UserProfile } from '@/features/profile/interfaces/profile.interfaces'
import profile from '../../../messages/es/profile.json'
import common from '../../../messages/es/common.json'

const actions = vi.hoisted(() => ({ updateProfile: vi.fn(), uploadImage: vi.fn() }))
vi.mock('@/features/profile/store/profile.store', () => ({
  useProfileStore: (select: (store: typeof actions) => unknown) => select(actions),
}))

const user: UserProfile = {
  id: 'profile', userId: 'member', username: 'ana.lopez', firstName: 'Ana', secondName: 'Elena',
  lastName: 'López', displayName: 'Ana', coverPhotoUrl: '/cover.jpg',
  createdAt: new Date(), updatedAt: new Date(),
}
const labels = profile.dialogs.editProfile

function view(coverOnly = true) {
  const close = vi.fn()
  render(
    <NextIntlClientProvider locale="es" timeZone="UTC" messages={{ profile, common }}>
      <EditProfileDialog user={user} open onOpenChange={close} coverOnly={coverOnly} />
    </NextIntlClientProvider>,
  )
  return close
}

describe('Profile cover editor', () => {
  beforeEach(() => vi.clearAllMocks())

  it('saves framing without uploading the same file or resubmitting identity fields', async () => {
    const close = view()
    expect(await screen.findByRole('dialog', { name: common.editCover })).toBeVisible()
    expect(screen.queryByRole('textbox')).toBeNull()
    const save = screen.getByRole('button', { name: labels.save })
    expect(save).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: labels.coverReposition }))
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '130' } })
    expect(save).toBeEnabled()
    fireEvent.click(save)
    await waitFor(() => expect(close).toHaveBeenCalledWith(false))
    expect(actions.uploadImage).not.toHaveBeenCalled()
    expect(actions.updateProfile).toHaveBeenCalledExactlyOnceWith({
      coverOffsetX: 50, coverOffsetY: 50, coverZoom: 130,
    })
  })

  it('retains the full form and distinct middle name when editing the profile', async () => {
    view(false)
    expect(await screen.findByRole('dialog', { name: labels.title })).toBeVisible()
    expect(screen.getByLabelText(labels.secondNameLabel)).toHaveValue('Elena')
    fireEvent.click(screen.getByRole('button', { name: labels.cancel }))
    expect(actions.updateProfile).not.toHaveBeenCalled()
    expect(actions.uploadImage).not.toHaveBeenCalled()
  })
})
