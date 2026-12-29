'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { pricingAccess } from '@/features/admin/server/city-pricing'
import { getServerClient } from '@/utils/supabase/server'

const request = z.object({
  id: z.uuid(), cityId: z.uuid(), revision: z.int().positive(),
  kind: z.enum(['monthly', 'annual', 'service', 'institution']),
  offer: z.string().min(1).max(500), email: z.email().max(254),
  message: z.string().trim().min(1).max(2000),
  institution: z.string().trim().min(2).max(150).optional(),
  certificates: z.int().min(1).max(10000000).optional(),
}).refine(row => row.kind !== 'institution' ||
  (row.offer === 'education' && row.institution && row.certificates))

export async function requestPricing(input: unknown) {
  const parsed = request.safeParse(input)
  if (!parsed.success) return 'Revisa el correo y completa los campos obligatorios.'
  const client = await getServerClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || user.is_anonymous) return 'Inicia sesión con una cuenta registrada.'
  const row = parsed.data
  const institutional = row.kind === 'institution'
  const { data, error } = await client.rpc('request_city_pricing', {
    p_id: row.id, p_city: row.cityId, p_revision: row.revision, p_kind: row.kind,
    p_offer: row.offer, p_email: row.email, p_message: row.message,
    p_institution: institutional ? row.institution : null,
    p_certificates: institutional ? row.certificates : null,
  })
  if (error) return 'No se pudo enviar la solicitud. Inténtalo de nuevo.'
  if (data === 'duplicate') return 'Ya tienes una solicitud abierta. Consulta Mis solicitudes.'
  if (data !== 'sent') return 'La oferta cambió. Recarga la página y revisa las tarifas.'
  refreshRequests()
  return null
}

export async function updatePricingRequest(cityId: string, id: string, status: string) {
  if (!z.uuid().safeParse(cityId).success || !z.uuid().safeParse(id).success ||
    !['read', 'resolved'].includes(status)) return false
  const client = await pricingAccess(cityId)
  if (!client) return false
  const { data, error } = await client.from('city_pricing_requests').update({ status })
    .eq('city_id', cityId).eq('id', id).neq('status', 'resolved').select('id').maybeSingle()
  if (error || !data) return false
  refreshRequests()
  return true
}

function refreshRequests() {
  revalidatePath('/cities/[slug]/tarifas/solicitudes', 'page')
  revalidatePath('/cities/[slug]/planes/solicitudes', 'page')
}
