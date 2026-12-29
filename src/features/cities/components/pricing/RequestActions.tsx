'use client'

import { useState } from 'react'
import { updatePricingRequest } from '../../actions/pricing.actions'

export function RequestActions({ cityId, id, unread }: { cityId: string; id: string; unread: boolean }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function change(status: string) {
    setBusy(true)
    try {
      setFailed(!await updatePricingRequest(cityId, id, status))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-4">
      {unread && <button disabled={busy} className="underline" onClick={() => change('read')}>Marcar como leída</button>}
      <button disabled={busy} className="underline" onClick={() => change('resolved')}>Marcar como resuelta</button>
      {failed && <p role="alert">No se pudo actualizar. Recarga la página para comprobar el estado.</p>}
    </div>
  )
}
