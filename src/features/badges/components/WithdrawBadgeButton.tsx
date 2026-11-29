'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { withdrawBadgeRequest } from '@/features/badges/actions/requests.actions'

export function WithdrawBadgeButton({ requestId }: { requestId: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const withdraw = () => {
    if (!window.confirm('¿Retirar tu solicitud de insignia?')) return
    startTransition(async () => {
      setError(null)
      try {
        const result = await withdrawBadgeRequest(requestId)
        if (result.ok) router.refresh()
        else setError('No pudimos retirar tu solicitud. Actualiza la página y vuelve a intentarlo.')
      } catch {
        setError('No pudimos consultar el estado de tu solicitud. Actualiza la página.')
      }
    })
  }
  return (
    <>
      <button type="button" onClick={withdraw} disabled={pending} className="underline">
        {pending ? 'Retirando…' : 'Retirar solicitud'}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
