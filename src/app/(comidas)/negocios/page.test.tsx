import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createTranslator, NextIntlClientProvider } from 'next-intl'
import businessesMessages from '../../../../messages/es/businesses.json'
import avatar from '../../../../messages/es/avatar.json'
import NegociosPage from './page'

vi.mock('next-intl/server', () => ({ getTranslations: async () => createTranslator({
  locale: 'es', messages: businessesMessages.directorySearch,
}) }))
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/utils/supabase/server', () => ({ getServerClient: async () => ({ rpc }) }))
vi.mock('@/features/auth/actions/auth.actions', () => ({ getAuthUser: async () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))

async function renderDirectory(count: number | undefined, q?: string) {
  const businesses = ['Luna', 'Sol'].map((name, i) => ({
    id: name, slug: name.toLowerCase(), name, category: 'CAFE', review_count: 32, is_verified: i === 1,
  }))
  rpc.mockResolvedValueOnce({ data: { data: businesses.slice(0, count ?? businesses.length), count, categories: ['CAFE'] } })
  render(<NextIntlClientProvider locale="es" messages={{businesses: businessesMessages, avatar}}>
    {await NegociosPage({ searchParams: Promise.resolve({ q }) })}
  </NextIntlClientProvider>)
  expect(rpc).toHaveBeenCalledWith('search_business_directory', expect.objectContaining({ q: q?.trim() || '' }))
  return within(screen.getByRole('region', { name: /Encuentra un negocio cerca de ti/ }))
}

it.each([
  [1243, undefined, 'Negocios en el directorio'],
  [12, ' Café ', 'Resultados para «Café»'],
  [1, 'Luna', 'Resultado para «Luna»'],
  [0, 'Sushi', 'Resultados para «Sushi»'],
] as const)('presenta el conteo %i con el alcance de la consulta', async (count, q, label) => {
  const hero = await renderDirectory(count, q)
  expect(hero.getByRole('term')).toHaveTextContent(label)
  expect(hero.getByRole('definition')).toHaveTextContent(count.toLocaleString('es'))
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

it('combina categoría, zona, precio y horario antes de paginar', async () => {
  rpc.mockResolvedValueOnce({ data: { data: [], categories: ['CAFE'], count: 0 } })
  const params = { category: 'CAFE', city: 'Centro', maxUsd: '4.75', openNow: '1', page: '2' }
  const view = await NegociosPage({ searchParams: Promise.resolve(params) })
  render(<NextIntlClientProvider locale="es" messages={{ businesses: businessesMessages, avatar }}>{view}</NextIntlClientProvider>)
  expect(rpc).toHaveBeenCalledWith('search_business_directory', {
    q: '', category: 'CAFE', area: 'Centro', max_usd: 4.75, open_now: true, page_number: 2,
  })
  expect(screen.getByRole('option', { name: 'Café' })).toHaveValue('CAFE')
  expect(screen.getByRole('checkbox', { name: 'Abiertos ahora' })).toBeChecked()
})
