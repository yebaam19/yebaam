import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import NegociosPage from './page'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/utils/supabase/server', () => ({ getServerClient: async () => ({ rpc }) }))
vi.mock('@/features/auth/actions/auth.actions', () => ({ getAuthUser: async () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))

async function renderDirectory(count: number | undefined, q?: string) {
  const businesses = ['Luna', 'Sol'].map((name, i) => ({
    id: name, slug: name.toLowerCase(), name, category: 'CAFE', review_count: 32, is_verified: i === 1,
  }))
  rpc.mockResolvedValueOnce({ data: { data: businesses.slice(0, count ?? businesses.length), count } })
  render(await NegociosPage({ searchParams: Promise.resolve({ q }) }))
  expect(rpc).toHaveBeenCalledWith('get_businesses', expect.objectContaining({ p_search: q?.trim() || null }))
  return within(screen.getByRole('region', { name: /El sabor de tu ciudad/ }))
}

it.each([
  [1243, undefined, 'Negocios en el directorio'],
  [12, ' Café ', 'Resultados para «Café»'],
  [1, 'Luna', 'Resultado para «Luna»'],
  [0, 'Sushi', 'Resultados para «Sushi»'],
] as const)('presenta el conteo %i con el alcance de la consulta', async (count, q, label) => {
  const hero = await renderDirectory(count, q)
  expect(hero.getByRole('term')).toHaveTextContent(label)
  expect(hero.getByRole('definition')).toHaveTextContent(count.toLocaleString('es-CO'))
  expect(hero.queryByText(/verificad|platos visibles|interacciones|promedio|reseñas/i)).toBeNull()
  if (count === 1243) {
    const [luna, sol] = screen.getAllByRole('article')
    expect(within(luna).queryByText('✓')).toBeNull()
    expect(within(sol).getByText('✓')).toBeVisible()
  }
})

it('omite el conteo si la respuesta contiene filas sin total', async () => {
  const hero = await renderDirectory(undefined)
  expect(hero.queryByRole('definition')).toBeNull()
  expect(screen.getAllByRole('article')).toHaveLength(2)
})
