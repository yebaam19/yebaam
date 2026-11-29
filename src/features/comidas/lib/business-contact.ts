import { safeExternalHref } from '@/lib/safe-href'
import type { Business } from '../types'
import type { DirectoryDetails } from './directory-details'

type ContactDetails = Pick<Business, 'whatsapp' | 'phone' | 'email' | 'website' | 'facebook' | 'instagram' | 'tiktok'>
  & Pick<DirectoryDetails, 'action_kind' | 'action_url'>

function phoneNumber(value: string | null | undefined) {
  const number = value?.trim().replace(/[\s().-]/g, '') ?? ''
  return /^\+?\d{7,15}$/.test(number) ? number : null
}

export function businessContactLinks(business: ContactDetails) {
  const whatsapp = phoneNumber(business.whatsapp)
  const phone = phoneNumber(business.phone)
  const email = business.email?.trim()
  const instagram = business.instagram?.trim().replace(/^@/, '')
  const tiktok = business.tiktok?.trim().replace(/^@/, '')
  return {
    whatsapp: whatsapp ? `https://wa.me/${whatsapp.replace(/^\+/, '')}` : null,
    phone: phone ? `tel:${phone}` : null,
    email: email && /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(email) ? `mailto:${email}` : null,
    website: safeExternalHref(business.website),
    instagram: instagram && /^[a-z\d._]{1,30}$/i.test(instagram)
      ? `https://www.instagram.com/${instagram}/` : safeExternalHref(instagram),
    facebook: safeExternalHref(business.facebook),
    tiktok: tiktok && /^[a-z\d._]{1,24}$/i.test(tiktok)
      ? `https://www.tiktok.com/@${tiktok}` : safeExternalHref(tiktok),
  }
}

export function businessAction(business: ContactDetails) {
  const configured = safeExternalHref(business.action_url)
  const kind = business.action_kind ?? 'contact'
  if (configured?.startsWith('https://')) return { kind, href: configured }

  const links = businessContactLinks(business)
  const direct = links.whatsapp || links.phone || links.email
  if (direct) return { kind, href: direct }

  const page = links.website || links.instagram || links.facebook || links.tiktok
  return page ? { kind: 'contact' as const, href: page } : null
}
