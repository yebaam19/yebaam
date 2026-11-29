import { beforeEach, expect, it, vi } from 'vitest'
import { getBusinessCommunityPreviews } from './engagement.server'
import { getBusinessBySlug } from './business.server'
import { toggleFollow, retryCommunityPreview } from '../actions/engagement.actions'
import { revalidatePath } from 'next/cache'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/utils/supabase/server', () => ({ getServerClient: async () => ({ rpc }) }))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))
vi.mock('@/features/auth/actions/auth.actions', () => ({ getAuthUser: async () => ({ id: 'user' }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

beforeEach(() => vi.resetAllMocks())

it.each(['customers', 'followers'])('aísla el error de %s y conserva la otra lista', async (kind) => {
  rpc.mockImplementation(async (name) => {
    if (name === 'get_business_customers_preview' && kind === 'customers') throw new Error('timeout')
    if (name === 'get_business_followers_preview' && kind === 'followers') return { error: { message: 'unavailable' } }
    return { data: [{ id: 'id', name: 'Persona ficticia' }] }
  })
  const lists = await getBusinessCommunityPreviews('business')
  expect(lists[kind as keyof typeof lists]).toBeNull()
  expect(lists[kind === 'customers' ? 'followers' : 'customers']).toHaveLength(1)
})

it('respeta la visibilidad de la ficha al reintentar', async () => {
  rpc.mockResolvedValueOnce({ data: [] })
  expect(await retryCommunityPreview('invisible', 'customers')).toBeNull()
  expect(rpc).toHaveBeenCalledExactlyOnceWith('get_business_by_slug', { p_slug: 'invisible' })
})

it.each([true, false])('distingue fallo de carta (%s) y carta vacía con la ficha disponible', async (failed) => {
  rpc.mockImplementation(async (name) => {
    if (name === 'get_business_by_slug') return { data: [{ id: 'business' }] }
    if (name === 'get_menus_by_business' && failed) return { error: { message: 'transitorio' } }
    return { data: [] }
  })
  const business = await getBusinessBySlug('luna')
  expect(business?.id).toBe('business')
  expect(business?.menuUnavailable).toBe(failed)
  expect(business?.menus).toEqual(failed ? undefined : [])
})

it('invalida directorio, ficha y Mis seguidos tras confirmar el cambio', async () => {
  rpc.mockResolvedValueOnce({ data: { is_following: true, followers_count: 1 } })
  await toggleFollow('business')
  expect(revalidatePath).toHaveBeenCalledWith('/negocios')
  expect(revalidatePath).toHaveBeenCalledWith('/negocios/[slug]', 'page')
  expect(revalidatePath).toHaveBeenCalledWith('/negocios/mis-seguidos')
})
