'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { pricingAccess, pricingSchema } from '../server/city-pricing'

const inputSchema = z.object({
  cityId: z.uuid(),
  revision: z.int().nonnegative(),
  catalog: pricingSchema,
})

export async function savePricing(input: unknown): Promise<{ revision: number } | { error: string }> {
  const parsed = inputSchema.safeParse(input)
  if (!parsed.success) {
    const field = parsed.error.issues[0].path.join('.')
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
