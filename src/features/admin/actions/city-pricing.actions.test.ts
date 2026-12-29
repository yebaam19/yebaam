import { beforeEach, expect, it, vi } from 'vitest'
import { template } from '../components/cities/pricing/catalog'
import { readPricing } from '../server/city-pricing'
import { savePricing } from './city-pricing.actions'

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
