export const plans = [
  { name: 'Básico', description: 'Para descubrir la ciudad.', monthly: '0', annual: '0', badge: '' },
  { name: 'Plata', description: 'Para profesionales locales.', monthly: '15000', annual: '150000', badge: '' },
  { name: 'Oro', description: 'Para negocios en crecimiento.', monthly: '30000', annual: '300000', badge: 'Destacado' },
  { name: 'Platino', description: 'Para equipos con varias sedes.', monthly: '60000', annual: '600000', badge: '' },
].map(plan => ({ ...plan, currency: 'COP', action: 'Elegir plan' }))

export const benefits = [
  { id: 'profile', name: 'Perfil local', included: [true, true, true, true] },
  { id: 'directory', name: 'Ficha en el directorio', included: [false, true, true, true] },
  { id: 'reports', name: 'Informes de visitas', included: [false, false, true, true] },
  { id: 'branches', name: 'Gestión de sedes', included: [false, false, false, true] },
]

export const services = [
  {
    id: 'education', name: 'Títulos y diplomados', audience: 'Profesionales e instituciones',
    description: 'Verifica tus estudios o valida certificados de tus egresados.',
    items: 'Títulos y certificados en el perfil\nValidación por lotes para instituciones',
    action: 'Verificar estudios', institution: 'Solicitar convenio institucional',
  },
  {
    id: 'business', name: 'Autenticación de negocios', audience: 'Empresas',
    description: 'Acredita la identidad y ubicación de tu negocio.',
    items: 'Comprobación de datos comerciales\nSello de confianza',
    action: 'Verificar negocio',
  },
  {
    id: 'award', name: 'Insignias de logros', audience: 'Personas',
    description: 'Destaca los méritos que has conseguido en tu comunidad.',
    items: 'Validación de reconocimientos\nInsignia en el perfil',
    action: 'Solicitar insignia',
  },
  {
    id: 'ads', name: 'Herramientas publicitarias', audience: 'Anunciantes',
    description: 'Promueve tus publicaciones sin suscripción mensual.',
    items: 'Banners locales\nSegmentación de audiencia',
    action: 'Crear anuncio',
  },
].map(service => ({ ...service, visible: true, price: 'Cotizar', icon: service.id }))

export type Plan = typeof plans[number]
export type Benefit = typeof benefits[number]
export type Service = typeof services[number]

export const template = { title: 'Servicios adicionales y verificaciones', plans, benefits, services }
export type Catalog = typeof template

export type Offer = { kind: 'monthly' | 'annual' | 'service' | 'institution'; id: string; name: string }
export const offerLabels = {
  monthly: 'Plan mensual', annual: 'Plan anual', service: 'Servicio', institution: 'Convenio institucional',
}
