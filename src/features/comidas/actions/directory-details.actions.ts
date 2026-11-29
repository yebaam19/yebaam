'use server'

import { isSafeExternalUrl } from '@/lib/safe-href'
import { revalidatePath } from 'next/cache'
import { getServerClient } from '@/utils/supabase/server'

export async function saveDirectoryDetails(id: string, form: FormData) {
  const client = await getServerClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return false
  const value = (key: string) => String(form.get(key) ?? '').trim()
  const url = value('url')
  if (url && (!url.startsWith('https://') || !isSafeExternalUrl(url))) return false
  const href = value('url')
  if (href && (!URL.canParse(href) || new URL(href).protocol !== 'https:')) return false
  const weekly = form.has('schedule')
  const hours: Record<string, { open: string; close: string }> = {}
  for (let day = 1; weekly && day <= 7; day++) {
    if (form.has('day-' + day)) hours[day] = { open: value('open-' + day), close: value('close-' + day) }
  }
  const { error } = await client.rpc('save_business_directory_details', {
    business_id: id, area: value('area') || null, time_zone: weekly ? value('zone') : null,
    hours: weekly ? hours : null, action_kind: value('kind'), action_url: url || null,
  })
  if (error) return false
  revalidatePath('/negocios', 'layout')
  return true
}
