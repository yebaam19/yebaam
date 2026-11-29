import { fireEvent, render as renderUI, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextIntlClientProvider } from 'next-intl'
import messages from '../../../../../messages/es/businesses.json'
import type { ReactElement } from 'react'
import { NegociosList } from './NegociosList'
import { BusinessCommunitySection } from './detail/BusinessCommunitySection'
import { retryCommunityPreview, toggleFollow } from '../../actions/engagement.actions'
import type { Business } from '../../types'

vi.mock('../../actions/engagement.actions', () => ({
  retryCommunityPreview: vi.fn(),
  toggleFollow: vi.fn(),
}))

function render(view: ReactElement) {
  return renderUI(<NextIntlClientProvider locale="es" messages={{ businesses: messages }}>{view}</NextIntlClientProvider>)
}

const business = { id: 'b1', slug: 'luna', name: 'Luna', category: 'CAFE' } as Business

describe('directorio de negocios', () => {
  beforeEach(() => vi.resetAllMocks())

  it('mantiene el resultado por categoría y actualiza la tarjeta, el filtro y el contador al seguir y dejar de seguir', async () => {
    vi.mocked(toggleFollow)
      .mockResolvedValueOnce({ is_following: true, followers_count: 1 })
      .mockResolvedValueOnce({ is_following: false, followers_count: 0 })
    render(<NegociosList businesses={[business]} initialQuery="café" isAuthenticated followedIds={new Set()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Seguir Luna' }))
    fireEvent.click(await screen.findByRole('button', { name: /Siguiendo \(1\)/ }))
    expect(screen.getByRole('heading', { name: 'Luna' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Dejar de seguir Luna' }))
    expect(await screen.findByText('Sin resultados para "café"')).toBeVisible()
    expect(screen.queryByText('Aún no sigues ningún negocio')).toBeNull()
    expect(screen.getByRole('link', { name: 'Limpiar búsqueda' })).toHaveAttribute('href', '/negocios')
    expect(toggleFollow).toHaveBeenCalledTimes(2)
  })

  it('conserva el estado si falla el cambio y distingue la lista de seguidos vacía sin búsqueda', async () => {
    vi.mocked(toggleFollow).mockRejectedValueOnce(new Error('transitorio'))
    render(<NegociosList businesses={[business]} isAuthenticated followedIds={new Set()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Seguir Luna' }))
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Seguir Luna' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: /Siguiendo/ }))
    expect(screen.getByText('Aún no sigues ningún negocio')).toBeVisible()
  })

  it('reintenta solo la lista fallida y solo ofrece los perfiles disponibles', async () => {
    const customers = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: `Cliente ${i}` }))
    vi.mocked(retryCommunityPreview).mockResolvedValue([{ id: 's', name: 'Seguidor' }])
    render(<BusinessCommunitySection businessSlug="b1" businessName="Luna" customersCount={25}
      customers={customers} followers={null} />)
    expect(screen.getByText('Cliente 0')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Ver 6 perfiles' })).toBeVisible()
    expect(screen.getByText('No se pudieron cargar los seguidores.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.getByText('Seguidor')).toBeVisible())
    expect(screen.getByText('Cliente 0')).toBeVisible()
    expect(retryCommunityPreview).toHaveBeenCalledExactlyOnceWith('b1', 'followers')
  })
})
