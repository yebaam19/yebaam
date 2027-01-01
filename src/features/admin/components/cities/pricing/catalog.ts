export const plans = ['Básico', 'Plata', 'Oro', 'Platino'].map(name => ({
  name, description: '', badge: '', monthly: '', annual: '', currency: '', action: 'Elegir plan',
}))

export type Benefit = { id: string; name: string; included: boolean[] }
const benefits: Benefit[] = []

export const services = [
  {
    id: 'education', name: 'Títulos y diplomados', audience: 'Profesionales e instituciones',
    description: 'Acredita tus estudios en tu perfil profesional.',
    items: 'Verificación de títulos y certificados\nConvenios para validar certificados de egresados por lotes',
    action: 'Verificar estudios', institution: 'Solicitar convenio institucional',
  },
  {
    id: 'business', name: 'Autenticación de negocios', audience: 'Empresas locales',
    description: 'Acredita tu negocio ante la comunidad local.',
    items: 'Validación de la identidad comercial y la dirección física\nSello de confianza en el perfil del negocio',
    action: 'Verificar negocio',
  },
  {
    id: 'award', name: 'Insignias de logros', audience: 'Personas',
    description: 'Destaca tu trayectoria y tus méritos en tu perfil.',
    items: 'Validación de logros y reconocimientos de la comunidad\nEmisión de insignias personales',
    action: 'Solicitar insignia',
  },
  {
    id: 'ads', name: 'Herramientas publicitarias', audience: 'Anunciantes',
    description: 'Promociona tus publicaciones en el portal de la ciudad.',
    items: 'Banners locales\nSegmentación de audiencia',
    action: 'Solicitar publicidad',
  },
].map(service => ({ ...service, visible: true, price: '', icon: service.id }))

export type Plan = typeof plans[number] & {
  frequency?: 'monthly' | 'annual' | 'both'
  annualBadge?: string
  monthlyUrl?: string
  annualUrl?: string
}
export type Service = typeof services[number] & { url?: string; institutionUrl?: string }

export const template = { title: 'Servicios adicionales y verificaciones', plans, benefits, services }
export type Catalog = { title: string; plans: Plan[]; benefits: Benefit[]; services: Service[] }

export type Offer = { kind: 'monthly' | 'annual' | 'service' | 'institution'; id: string; name: string; url?: string }
export const offerLabels = {
  monthly: 'Plan mensual', annual: 'Plan anual', service: 'Servicio', institution: 'Convenio institucional',
}
