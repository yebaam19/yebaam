export function HeroStats({ count, query }: { count: number | null; query: string }) {
  if (count === null) return null

  const label = query
    ? `${count === 1 ? 'Resultado' : 'Resultados'} para «${query}»`
    : `${count === 1 ? 'Negocio' : 'Negocios'} en el directorio`

  return (
    <dl className="flex flex-col" aria-label="Conteo de negocios">
      <dt className="text-sm font-semibold text-neutral-700">{label}</dt>
      <dd className="text-2xl font-black tracking-tight text-neutral-900">{count.toLocaleString('es-CO')}</dd>
    </dl>
  )
}
