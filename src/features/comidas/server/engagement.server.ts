import { cache } from 'react'
import * as Sentry from '@sentry/nextjs'
import { getServerClient } from '@/utils/supabase/server'
import type { Business, CommunityUserPreview } from '../types'

export interface EngagementState {
  is_followed: boolean
  is_liked: boolean
  is_customer: boolean
  followers_count: number
  likes_count: number
  customers_count: number
}

export interface CommunityPreviews {
  customers: CommunityUserPreview[] | null
  followers: CommunityUserPreview[] | null
}

const EMPTY: EngagementState = {
  is_followed: false,
  is_liked: false,
  is_customer: false,
  followers_count: 0,
  likes_count: 0,
  customers_count: 0,
}

export const getBusinessEngagement = cache(
  async (businessId: string): Promise<EngagementState> => {
    const client = await getServerClient()
    const { data, error } = await client.rpc('get_business_engagement', {
      p_business_id: businessId,
    })
    if (error) throw new Error(error.message)
    return (data ?? EMPTY) as EngagementState
  }
)

export const getFollowedBusinesses = cache(
  async (limit = 48) => {
    const client = await getServerClient()
    const { data, error } = await client.rpc('get_businesses_followed_by_user', {
      p_limit: limit,
    })
    if (error) {
      Sentry.captureException(error, { tags: { rpc: 'get_businesses_followed_by_user' } })
      throw new Error('No se pudieron cargar los negocios seguidos')
    }
    return (data ?? []) as Business[]
  }
)

export async function getCommunityPreview(businessId: string, kind: keyof CommunityPreviews) {
  const rpc = kind === 'customers' ? 'get_business_customers_preview' : 'get_business_followers_preview'
  try {
    const client = await getServerClient()
    const { data, error } = await client.rpc(rpc, { p_business_id: businessId, p_limit: 6 })
    if (error) throw error
    return (data ?? []) as CommunityUserPreview[]
  } catch (error) {
    Sentry.captureException(error, { tags: { rpc, businessId } })
    return null
  }
}

export const getBusinessCommunityPreviews = cache(
  async (businessId: string): Promise<CommunityPreviews> => {
    const [customers, followers] = await Promise.all([
      getCommunityPreview(businessId, 'customers'), getCommunityPreview(businessId, 'followers'),
    ])
    return { customers, followers }
  }
)
