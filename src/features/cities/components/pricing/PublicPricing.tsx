'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { CatalogPreview } from '@/features/admin/components/cities/pricing/CatalogPreview'
import { offerLabels, type Catalog, type Offer } from '@/features/admin/components/cities/pricing/catalog'
import { requestPricing } from '../../actions/pricing.actions'

type Props = { catalog: Catalog } & ({ demo: true } | {
  demo?: false
  cityId: string
  slug: string
  registered: boolean
  revision: number
})

const field = 'mt-1 block w-full rounded-lg border-neutral-300 dark:bg-neutral-800'

export function PublicPricing(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [offer, setOffer] = useState<Offer>()
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const institutional = offer?.kind === 'institution'
  const path = props.demo ? '' : '/cities/' + props.slug + '/planes'

  function open(selected: Offer) {
    setOffer(selected)
    setError('')
    setSent(false)
    setId(crypto.randomUUID())
    dialog.current?.showModal()
  }

  async function submit(form: HTMLFormElement) {
    if (props.demo || !offer || sending) return
    const fields = new FormData(form)
    setSending(true)
    setError('')
    try {
      const failure = await requestPricing({
        id, cityId: props.cityId, revision: props.revision, kind: offer.kind, offer: offer.id,
        email: fields.get('email'), message: fields.get('message'),
        ...(institutional && {
          institution: fields.get('institution'), certificates: Number(fields.get('certificates')),
        }),
      })
      if (failure) setError(failure)
      else setSent(true)
    } catch {
      setError('No se pudo confirmar el envío. Inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <CatalogPreview {...props.catalog} onRequest={open} />
      <dialog ref={dialog} aria-labelledby="request-title" onCancel={event => { if (sending) event.preventDefault() }}
        className="m-auto w-[min(92vw,30rem)] rounded-2xl bg-white p-6 text-neutral-900 backdrop:bg-black/50 dark:bg-neutral-900 dark:text-white">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="request-title" className="text-lg font-semibold [overflow-wrap:anywhere]">
            {offer && offerLabels[offer.kind]} · {offer?.name}
          </h2>
          <button disabled={sending} onClick={() => dialog.current?.close()} className="underline">Cerrar</button>
        </div>
        {!props.demo && !props.registered ? (
          <Link href={{ pathname: '/login', query: { redirect: path } }} className="underline">Inicia sesión para enviar tu solicitud</Link>
        ) : sent ? (
          <div role="status">
            <p>Solicitud enviada al equipo de la ciudad.</p>
            <Link className="underline" href={{ pathname: path + '/solicitudes' }}>Mis solicitudes</Link>
          </div>
        ) : (
          <form key={id} onSubmit={event => { event.preventDefault(); void submit(event.currentTarget) }}>
            <fieldset disabled={props.demo || sending} className="space-y-4 text-sm">
              {institutional && (
                <>
                  <label className="block">Institución educativa
                    <input className={field} name="institution" autoComplete="organization" required minLength={2} maxLength={150} />
                  </label>
                  <label className="block">Cantidad estimada de certificados
                    <input className={field} name="certificates" type="number" required min={1} max={10000000} />
                  </label>
                </>
              )}
              <label className="block">{institutional ? 'Correo institucional' : 'Correo de contacto'}
                <input className={field} name="email" type="email" required autoComplete="email" maxLength={254} />
              </label>
              <label className="block">{institutional ? 'Programas y alcance del convenio' : 'Cuéntanos qué necesitas'}
                <textarea className={field} name="message" required rows={4} maxLength={2000} />
              </label>
              {props.demo ? (
                <p>Vista previa del formulario. Los campos y el envío están desactivados.</p>
              ) : (
                <p>El equipo de la ciudad usará estos datos para responderte. Omite documentos de identidad y datos de estudiantes.</p>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="w-full rounded-lg bg-primary-900 py-3 font-medium text-white disabled:opacity-60">
                {sending ? 'Enviando…' : institutional ? 'Solicitar convenio' : 'Enviar solicitud'}
              </button>
            </fieldset>
          </form>
        )}
      </dialog>
    </>
  )
}
