'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { pricingAccess, pricingSchema, readPricing } from '../server/city-pricing'

const inputSchema = z.object({
  cityId: z.uuid(),
  revision: z.int().nonnegative(),
  catalog: pricingSchema,
})

export async function savePricing(input: unknown): Promise<{ revision: number } | { error: string }> {
  const parsed = inputSchema.safeParse(input)
  if (!parsed.success) {
    const path = parsed.error.issues[0].path
    if (String(path.at(-1)).toLowerCase().endsWith('url')) {
      const item = path[1] === 'plans' ? 'plan' : 'servicio'
      return { error: `Revisa los enlaces del ${item} ${Number(path[2]) + 1}. Usa https:// sin credenciales o deja el campo vacío.` }
    }
    const field = path.join('.')
    return { error: 'Revisa los campos obligatorios, precios y monedas de tres letras (' + field + ').' }
  }
  const { cityId, revision, catalog } = parsed.data
  const client = await pricingAccess(cityId)
  if (!client) return { error: 'No tienes permiso para editar las tarifas de esta ciudad.' }

  const table = client.from('city_pricing_drafts')
  const write = revision === 0
    ? table.insert({ city_id: cityId, catalog })
    : table.update({ catalog }).eq('city_id', cityId).eq('revision', revision)
  const { data, error } = await write.select('revision').maybeSingle()
  if (error && error.code !== '23505') return { error: 'No se pudo guardar el borrador. Revisa los datos e inténtalo de nuevo.' }
  if (!data) return { error: 'El borrador cambió. Copia tus cambios y recarga antes de volver a editar.' }

  revalidatePath('/admin/ciudades/[slug]', 'page')
  revalidatePath('/cities/[slug]/tarifas', 'page')
  return { revision: Number(data.revision) }
}

export async function publishPricing(cityId: string, revision: number, publish: boolean) {
  if (!z.uuid().safeParse(cityId).success || !Number.isSafeInteger(revision) || revision < 1 ||
    typeof publish !== 'boolean') return false
  const client = await pricingAccess(cityId)
  if (!client) return false
  const draft = await readPricing(cityId)
  if (draft?.revision !== revision) return false
  const { data, error } = await client.rpc('publish_city_pricing', {
    p_city: cityId, p_revision: revision, p_publish: publish,
  })
  if (error || data !== true) return false
  revalidatePath('/cities/[slug]', 'page')
  revalidatePath('/cities/[slug]/planes', 'page')
  revalidatePath('/cities/[slug]/tarifas', 'page')
  revalidatePath('/admin/ciudades/[slug]', 'page')
  return true
}
