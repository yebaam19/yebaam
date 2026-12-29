import 'server-only'
import { z } from 'zod'
import { pricingAccess, pricingSchema } from '@/features/admin/server/city-pricing'
import { getServerClient } from '@/utils/supabase/server'
import { withRetry } from '@/utils/supabase/with-retry'

export async function publishedRevision(cityId: string) {
  const client = await getServerClient()
  const { data, error } = await withRetry(() => client.from('city_pricing_publications')
    .select('revision').eq('city_id', cityId).maybeSingle())
  if (error) throw new Error('No se pudo comprobar la publicación.')
  return Number(data?.revision ?? 0)
}

export async function publicPricing(cityId: string) {
  const client = await getServerClient()
  const { data, error } = await withRetry(() => client.from('city_pricing_publications')
    .select('revision,catalog').eq('city_id', cityId).maybeSingle())
  if (error) throw new Error('No se pudieron cargar las tarifas.')
  if (!data) return null
  return { revision: Number(data.revision), catalog: pricingSchema.parse(data.catalog) }
}

const request = z.object({
  id: z.uuid(), name: z.string(), price: z.string(), email: z.string(), message: z.string(),
  institution: z.string().nullable(), certificates: z.number().nullable(), created_at: z.string(),
  kind: z.enum(['monthly', 'annual', 'service', 'institution']),
  status: z.enum(['new', 'read', 'resolved']),
}).transform(row => {
  if (row.kind === 'service' || row.kind === 'institution') return row
  // The stored plan snapshot joins amount and currency, even when the amount is empty.
  const [amount] = row.price.split(' ')
  return { ...row, price: amount ? row.price : '' }
})

export async function pricingRequests(cityId: string, inbox: boolean, cursor?: string) {
  const client = inbox ? await pricingAccess(cityId) : await getServerClient()
  if (!client) return null
  const user = inbox ? null : (await client.auth.getUser()).data.user
  if (!inbox && (!user || user.is_anonymous)) return null
  const [time, id] = cursor?.split('|') ?? []
  const valid = z.iso.datetime({ offset: true }).safeParse(time).success && z.uuid().safeParse(id).success
  const { data, error } = await withRetry(() => {
    let query = client.from('city_pricing_requests')
      .select('id,name,price,email,message,institution,certificates,created_at,kind,status')
      .eq('city_id', cityId)
    if (user) query = query.eq('sender_id', user.id)
    if (valid) query = query.or(`created_at.lt.${time},and(created_at.eq.${time},id.lt.${id})`)
    return query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(21)
  })
  if (error) throw new Error('No se pudieron cargar las solicitudes.')
  const rows = request.array().parse(data)
  const last = rows[19]
  return { rows: rows.slice(0, 20), next: rows.length > 20 ? last.created_at + '|' + last.id : null }
}
