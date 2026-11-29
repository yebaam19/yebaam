'use server'

import { revalidatePath } from 'next/cache'
import { getServerClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/features/auth/actions/auth.actions'
import { getBusinessSummaryBySlug } from '../server/business.server'
import { getCommunityPreview, type CommunityPreviews } from '../server/engagement.server'

async function requireUser() {
  const user = await getAuthUser()
  if (!user) throw new Error('No autenticado')
  return user
}

export async function toggleFollow(businessId: string) {
  await requireUser()
  const client = await getServerClient()
  const { data, error } = await client.rpc('toggle_business_follow', {
    p_business_id: businessId,
  })
  if (error) throw new Error(error.message)
  revalidatePath('/negocios')
  revalidatePath('/negocios/[slug]', 'page')
  revalidatePath('/negocios/mis-seguidos')
  return data as { is_following: boolean; followers_count: number }
}

export async function toggleLike(businessId: string) {
  await requireUser()
  const client = await getServerClient()
  const { data, error } = await client.rpc('toggle_business_like', {
    p_business_id: businessId,
  })
  if (error) throw new Error(error.message)
  return data as { has_liked: boolean; likes_count: number }
}

export async function toggleCustomer(businessId: string) {
  await requireUser()
  const client = await getServerClient()
  const { data, error } = await client.rpc('toggle_business_customer', {
    p_business_id: businessId,
  })
  if (error) throw new Error(error.message)
  return data as { is_customer: boolean; customers_count: number }
}

export async function retryCommunityPreview(slug: string, kind: keyof CommunityPreviews) {
  if (kind !== 'customers' && kind !== 'followers') throw new Error('Lista inválida')
  const business = await getBusinessSummaryBySlug(slug)
  return business ? getCommunityPreview(business.id, kind) : null
}
