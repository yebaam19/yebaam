import { fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CompleteAuthenticationBanner from '@/features/verification/components/CompleteAuthenticationBanner'
import { loadVerificationBanner, type VerificationBannerState } from '@/features/verification/queries/verification-banner'
import verification from '../../../messages/es/verification.json'

vi.mock('@/features/verification/queries/verification-banner', () => ({ loadVerificationBanner: vi.fn() }))

const labels = verification.banner
const verified: VerificationBannerState = {
  status: 'approved',
  isVerified: true,
  uniqueIdCode: 'ABC/123',
  pioneerNumber: 42,
  rejectionReason: null,
  checklist: { requiredInfo: true, photos: 5, terms: true, pending: false },
}

function view(state: VerificationBannerState, owner = 'owner') {
  vi.mocked(loadVerificationBanner).mockResolvedValue(state)
  return render(
    <NextIntlClientProvider locale="es" messages={{ verification }} timeZone="UTC">
      <CompleteAuthenticationBanner ownerUserId={owner} />
    </NextIntlClientProvider>,
  )
}

describe('Account verification on a personal profile', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('keeps the rejection reason visible and expands the four requirements', async () => {
    view({ ...verified, isVerified: false, status: 'rejected', rejectionReason: 'Foto borrosa' })
    const details = await screen.findByRole('button', { name: labels.statusRejected })
    expect(screen.getByText(/Foto borrosa/)).toBeVisible()
    expect(details).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    fireEvent.click(details)
    expect(details).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('checkbox')).toHaveLength(4)
    expect(screen.getByRole('checkbox', { name: labels.checklistInfo })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: labels.checklistDocument })).not.toBeChecked()
  })

  it('encodes the certificate link and scopes dismissal to one owner', async () => {
    const first = view(verified)
    const link = await screen.findByRole('link', { name: labels.downloadId })
    expect(link).toHaveAttribute('href', '/verification/certificate/ABC%2F123')
    fireEvent.click(screen.getByRole('button', { name: labels.dismissAria }))
    expect(link).not.toBeInTheDocument()
    expect(window.localStorage.getItem('yebaam.verifBanner.dismissed.owner')).toBe('1')
    first.unmount()
    view(verified, 'another')
    expect(await screen.findByRole('link', { name: labels.downloadId })).toBeVisible()
  })

  it('allows dismissal if browser storage is blocked', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Storage disabled', 'SecurityError')
    })
    view(verified)
    const button = await screen.findByRole('button', { name: labels.dismissAria })
    fireEvent.click(button)
    expect(button).not.toBeInTheDocument()
  })
})
