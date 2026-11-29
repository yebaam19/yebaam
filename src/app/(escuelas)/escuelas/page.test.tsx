import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EscuelasPage from './page'

const { getAuthUser, getMySchools, listSchools, refresh } = vi.hoisted(() => ({
  getAuthUser: vi.fn(), getMySchools: vi.fn(), listSchools: vi.fn(), refresh: vi.fn(),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/features/escuelas/server/school.server', () => ({ getMySchools, listSchools }))
vi.mock('@/features/auth/actions/auth.actions', () => ({ getAuthUser }))
vi.mock('@/features/escuelas/components/public/EscuelasList', () => ({
  EscuelasList: () => <div>Directorio público</div>,
}))

describe('directorio de escuelas', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    listSchools.mockResolvedValue({ data: [], count: 0 })
  })

  it('omite la consulta privada para invitados', async () => {
    getAuthUser.mockResolvedValue(null)
    render(await EscuelasPage({ searchParams: Promise.resolve({}) }))
    expect(getMySchools).not.toHaveBeenCalled()
    expect(screen.getByText('Directorio público')).toBeVisible()
    expect(screen.queryByText('Mis escuelas')).toBeNull()
  })

  it('distingue un usuario sin escuelas y una sesión que no se pudo cargar', async () => {
    getAuthUser.mockResolvedValueOnce({ id: 'inventado' }).mockRejectedValueOnce(new Error('Conexión'))
    getMySchools.mockResolvedValue([])
    const view = render(await EscuelasPage({ searchParams: Promise.resolve({}) }))
    expect(screen.queryByText('Mis escuelas')).toBeNull()
    view.rerender(await EscuelasPage({ searchParams: Promise.resolve({}) }))
    expect(screen.getByRole('status')).toHaveTextContent('No se pudieron cargar tus escuelas')
    expect(getMySchools).toHaveBeenCalledOnce()
  })

  it('mantiene el directorio y el acceso al reintento ante un error privado', async () => {
    getAuthUser.mockResolvedValue({ id: 'inventado' })
    getMySchools.mockRejectedValue(new Error('Error temporal simulado'))
    render(await EscuelasPage({ searchParams: Promise.resolve({}) }))
    expect(screen.getByText('Directorio público')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Mis escuelas' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refresh).toHaveBeenCalledOnce()
  })
})
