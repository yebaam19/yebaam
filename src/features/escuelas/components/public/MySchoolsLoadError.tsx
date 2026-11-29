'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'

export function MySchoolsLoadError() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <p role="status" className="text-sm text-neutral-600">
      No se pudieron cargar tus escuelas.{' '}
      <button type="button" disabled={pending} className="underline"
        onClick={() => startTransition(() => router.refresh())}>
        {pending ? 'Cargando…' : 'Reintentar'}
      </button>
    </p>
  )
}
