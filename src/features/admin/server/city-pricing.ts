import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { getServerClient } from '@/utils/supabase/server'
import { withRetry } from '@/utils/supabase/with-retry'
import { template } from '../components/cities/pricing/catalog'

const text = z.string().max(500)
const required = text.regex(/\S/)
const link = z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(2048).refine(value => {
  const url = URL.parse(value)
  return !!url && !url.username && !url.password
})]).optional()
const amount = z.union([z.literal(''), z.string().regex(/^\d{1,12}(\.\d{1,2})?$/)])
const unique = (rows: { id: string }[]) => new Set(rows.map(row => row.id)).size === rows.length

export const pricingSchema = z.object({
  title: required,
  plans: z.array(z.object({
    name: required, description: text, monthly: amount, annual: amount,
    frequency: z.enum(['monthly', 'annual', 'both']).optional(), annualBadge: text.optional(),
    monthlyUrl: link, annualUrl: link,
    badge: text, currency: z.union([z.literal(''), z.string().regex(/^[A-Za-z]{3}$/)]), action: required,
  }).refine(plan => (!plan.monthly && !plan.annual) || !!plan.currency, { path: ['currency'] })).length(4),
  benefits: z.array(z.object({
    id: required, name: required, included: z.array(z.boolean()).length(4),
  })).max(100).refine(unique),
  services: z.array(z.object({
    id: required, name: required, audience: text, description: text, items: z.string().max(3000),
    url: link, institutionUrl: link, action: required, institution: text.optional(), price: text.trim(), visible: z.boolean(),
    icon: z.enum(['education', 'award', 'business', 'ads']),
  })).max(100).refine(unique),
})

export const pricingAccess = cache(async (cityId: string) => {
  const client = await getServerClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || user.is_anonymous) return null

  const { data, error } = await withRetry(() => client.rpc('is_city_admin', {
    p_city_id: cityId, p_user_id: user.id,
  }))
  if (error) throw new Error('No se pudieron comprobar los permisos de la ciudad.')
  return data === true ? client : null
})

export async function readPricing(cityId: string) {
  const client = await pricingAccess(cityId)
  if (!client) return null
  const { data, error } = await withRetry(() => client.from('city_pricing_drafts')
    .select('catalog,revision').eq('city_id', cityId).maybeSingle())
  if (error) throw new Error('No se pudieron cargar las tarifas.')
  if (!data) return { catalog: template, revision: 0 }
  return { catalog: pricingSchema.parse(data.catalog), revision: Number(data.revision) }
}
