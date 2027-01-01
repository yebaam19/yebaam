import { beforeEach, expect, it, vi } from 'vitest'
import { requestPricing } from '@/features/cities/actions/pricing.actions'
import { template } from '../components/cities/pricing/catalog'
import { readPricing } from '../server/city-pricing'
import { publishPricing, savePricing } from './city-pricing.actions'

const { getUser, rpc, from, result } = vi.hoisted(() => ({
  getUser: vi.fn(), rpc: vi.fn(), from: vi.fn(), result: vi.fn(),
}))
vi.mock('@/utils/supabase/server', () => ({
  getServerClient: async () => ({ auth: { getUser }, rpc, from }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const cityId = '6aabbeae-f283-44cc-90f5-f3ec06feb5ce'
const input = { cityId, catalog: template, revision: 0 }
const query = {
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), maybeSingle: result,
}

beforeEach(() => {
  vi.clearAllMocks()
  getUser.mockResolvedValue({ data: { user: { id: 'manager' } } })
  rpc.mockResolvedValue({ data: true })
  from.mockReturnValue(query)
})

it('rejects invalid catalogs before accessing the database', async () => {
  expect(await savePricing({ ...input, catalog: { ...template, plans: [] } })).toHaveProperty('error')
  expect(from).not.toHaveBeenCalled()
})

it('denies anonymous accounts and managers from another city', async () => {
  getUser.mockResolvedValueOnce({ data: { user: { is_anonymous: true } } })
  expect(await savePricing(input)).toHaveProperty('error')
  expect(rpc).not.toHaveBeenCalled()
  rpc.mockResolvedValue({ data: false })
  expect(await readPricing(cityId)).toBeNull()
  expect(await savePricing(input)).toHaveProperty('error')
  expect(rpc).toHaveBeenCalledWith('is_city_admin', { p_city_id: cityId, p_user_id: 'manager' })
  expect(from).not.toHaveBeenCalled()
})

it('loads defaults only for absent rows and saves against the expected revision', async () => {
  result.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { revision: 1 } })
  expect(await readPricing(cityId)).toEqual({ catalog: template, revision: 0 })
  expect(await savePricing(input)).toEqual({ revision: 1 })
  expect(query.insert).toHaveBeenCalledWith({ city_id: cityId, catalog: template })
  result.mockResolvedValueOnce({ data: null })
  expect(await savePricing({ ...input, revision: 1 })).toHaveProperty('error')
  expect(query.update).toHaveBeenCalledWith({ catalog: template })
  expect(query.eq).toHaveBeenCalledWith('city_id', cityId)
  expect(query.eq).toHaveBeenCalledWith('revision', 1)
  result.mockResolvedValueOnce({ data: { catalog: { ...template, title: 'Cali' }, revision: 2 } })
  expect(await readPricing(cityId)).toMatchObject({ catalog: { title: 'Cali' }, revision: 2 })
})

it('publishes only a saved, current city revision', async () => {
  result.mockResolvedValue({ data: { revision: 2, catalog: template } })
  expect(await publishPricing(cityId, 1, true)).toBe(false)
  expect(rpc).not.toHaveBeenCalledWith('publish_city_pricing', expect.anything())
  expect(await publishPricing(cityId, 2, true)).toBe(true)
  expect(rpc).toHaveBeenLastCalledWith('publish_city_pricing', {
    p_city: cityId, p_revision: 2, p_publish: true,
  })
})

it('requires institutional details and a verified account before submitting', async () => {
  const offer = {
    id: cityId, cityId, revision: 1, kind: 'institution', offer: 'education',
    email: 'contact@example.org', message: 'Verificar diplomados',
  }
  expect(await requestPricing(offer)).toBeTruthy()
  const complete = { ...offer, institution: 'Universidad', certificates: 25 }
  getUser.mockResolvedValueOnce({ data: { user: null } })
  expect(await requestPricing(complete)).toContain('Inicia sesión')
  expect(rpc).not.toHaveBeenCalled()
  rpc.mockResolvedValueOnce({ data: 'sent' }).mockResolvedValueOnce({ data: 'duplicate' })
  expect(await requestPricing(complete)).toBeNull()
  expect(rpc).toHaveBeenCalledWith('request_city_pricing', expect.objectContaining({
    p_kind: 'institution', p_institution: 'Universidad', p_certificates: 25,
  }))
  expect(await requestPricing(complete)).toContain('solicitud abierta')
})

it('allows unpriced drafts but validates explicit prices and requires their currency', async () => {
  const plans = template.plans.map(plan => ({ ...plan, monthly: '0' }))
  expect(await savePricing({ ...input, catalog: { ...template, plans } })).toHaveProperty('error')
  const priced = plans.map(plan => ({ ...plan, currency: 'COP', annual: '120' }))
  result.mockResolvedValueOnce({ data: { revision: 1 } })
  expect(await savePricing({ ...input, catalog: { ...template, plans: priced } })).toEqual({ revision: 1 })
  expect(query.insert).toHaveBeenCalledWith({ city_id: cityId, catalog: { ...template, plans: priced } })
})

it('validates destinations and preserves the configured plan links', async () => {
  const withLink = (annualUrl: string) => ({ ...template, plans: template.plans.map(plan => ({ ...plan, annualUrl })) })
  for (const value of ['invalid', 'javascript:alert(1)', 'http://example.org', 'https://user@example.org']) {
    expect(await savePricing({ ...input, catalog: withLink(value) })).toHaveProperty('error')
  }
  expect(from).not.toHaveBeenCalled()
  const catalog = withLink('https://example.org/annual')
  result.mockResolvedValueOnce({ data: { revision: 1 } })
  expect(await savePricing({ ...input, catalog })).toEqual({ revision: 1 })
  expect(query.insert).toHaveBeenCalledWith({ city_id: cityId, catalog })
})
