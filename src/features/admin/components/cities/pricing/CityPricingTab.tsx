'use client'

import { useState } from 'react'
import type { Catalog } from './catalog'
import { publishPricing, savePricing } from '@/features/admin/actions/city-pricing.actions'
import { CatalogPreview } from './CatalogPreview'

const control = 'mt-1 block w-full rounded-lg border-neutral-300 text-sm dark:border-neutral-600 dark:bg-neutral-900'
const button = 'rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium disabled:opacity-40 dark:border-neutral-600'
const grid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'

function field(label: string, value: string, change: (value: string) => void, numeric = false) {
  return (
    <label className="block text-sm">{label}
      <input className={control} type={numeric ? 'number' : 'text'} min={numeric ? 0 : undefined}
        step={numeric ? '0.01' : undefined} value={value}
        onChange={event => {
          if (!numeric || event.target.validity.valid) change(event.target.value)
        }} />
    </label>
  )
}

function useRows<T>(initial: T[]) {
  const [rows, setRows] = useState(initial)
  function patch(index: number, changes: Partial<T>) {
    setRows(current => current.map((row, i) => i === index ? { ...row, ...changes } : row))
  }
  function move(index: number, offset: number) {
    const next = rows.slice()
    next.splice(index + offset, 0, ...next.splice(index, 1))
    setRows(next)
  }
  function controls(index: number) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={button} disabled={!index} onClick={() => move(index, -1)}>Subir</button>
        <button className={button} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>Bajar</button>
        <button className={button} onClick={() => setRows(rows.filter((_, i) => i !== index))}>Eliminar</button>
      </div>
    )
  }
  return { rows, patch, controls, add: (row: T) => setRows([...rows, row]) }
}

interface Props {
  cityId: string
  cityName: string
  publishedRevision?: number
  initial: { catalog: Catalog; revision: number }
}

export function CityPricingTab({ cityId, cityName, initial, publishedRevision = 0 }: Props) {
  const [published, setPublished] = useState(publishedRevision)
  const [saved, setSaved] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { plans, benefits, services } = initial.catalog
  const [editing, setEditing] = useState(true)
  const [title, setTitle] = useState(initial.catalog.title)
  const tiers = useRows(plans)
  const features = useRows(benefits)
  const extras = useRows(services)
  const catalog = { title, plans: tiers.rows, benefits: features.rows, services: extras.rows }
  const dirty = title !== saved.catalog.title || tiers.rows !== saved.catalog.plans ||
    features.rows !== saved.catalog.benefits || extras.rows !== saved.catalog.services

  async function changePublication(publish: boolean) {
    const question = publish
      ? '¿Publicar los planes y servicios visibles de ' + cityName + ' para todos los visitantes?'
      : '¿Retirar las tarifas públicas de ' + cityName + '? Se conservarán el borrador y las solicitudes.'
    if (!window.confirm(question)) return
    setSaving(true)
    setError('')
    try {
      if (!await publishPricing(cityId, saved.revision, publish)) {
        setError('No se pudo cambiar la publicación. Recarga y verifica la versión y tus permisos.')
        return
      }
      setPublished(publish ? saved.revision : 0)
    } catch {
      setError('Comprueba tu conexión y recarga para verificar la publicación.')
    } finally {
      setSaving(false)
    }
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const result = await savePricing({ cityId, revision: saved.revision, catalog })
      if ('error' in result) setError(result.error)
      else setSaved({ revision: result.revision, catalog })
    } catch {
      setError('No se pudo confirmar el guardado. Comprueba tu conexión e inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
        <div>
          <h2 className="font-semibold">Planes y servicios de {cityName}</h2>
          <p className="text-sm">{published ? 'Versión pública ' + published : 'Sin publicar'}. Guardar el borrador no cambia lo que ven los visitantes.</p>
        </div>
        <p role="status" className="text-sm">
          {saving ? 'Guardando…' : dirty ? 'Cambios sin guardar' : saved.revision ? 'Borrador guardado' : 'Plantilla de ejemplo'}
        </p>
        <button className={button} disabled={saving || (!dirty && saved.revision > 0)} onClick={save}>
          Guardar borrador
        </button>
        <button className="rounded-lg bg-primary-900 px-4 py-2 text-sm font-medium text-white" onClick={() => setEditing(!editing)}>
          {editing ? 'Ver vista previa' : 'Editar tarifas'}
        </button>
      </header>
      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <button className={button} disabled={saving || dirty || !saved.revision || saved.revision === published}
          onClick={() => changePublication(true)}>
          {published ? 'Actualizar publicación' : 'Publicar tarifas'}
        </button>
        {published > 0 && (
          <button className={button} disabled={saving} onClick={() => changePublication(false)}>Retirar publicación</button>
        )}
        {(!saved.revision || dirty) && <p className="text-sm">Guarda los cambios antes de publicar.</p>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {!editing ? (
        <CatalogPreview {...catalog} />
      ) : (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Planes</h3>
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            Deja los precios en blanco si aún no están definidos. Escribe 0 solo para indicar que un plan es gratis.
          </p>
          <p className="text-sm">Usa enlaces HTTPS para pagos o formularios externos. Deja el enlace vacío para recibir solicitudes en el portal.</p>
          {tiers.rows.map((plan, i) => (
            <details key={i} className="rounded-xl border border-neutral-300 p-4">
              <summary className="cursor-pointer font-medium">{plan.name || 'Plan sin nombre'}</summary>
              <div className={grid + ' mt-4'}>
                {field('Nombre', plan.name, name => tiers.patch(i, { name }))}
                {field('Descripción', plan.description, description => tiers.patch(i, { description }))}
                {field('Distintivo', plan.badge, badge => tiers.patch(i, { badge }))}
                <label className="text-sm">Frecuencia disponible
                  <select className={control} value={plan.frequency ?? 'both'} onChange={event => {
                    const value = event.target.value
                    if (value === 'monthly' || value === 'annual' || value === 'both') tiers.patch(i, { frequency: value })
                  }}>
                    <option value="both">Mensual y anual</option>
                    <option value="monthly">Solo mensual</option>
                    <option value="annual">Solo anual</option>
                  </select>
                </label>
                {field('Etiqueta de ahorro anual', plan.annualBadge ?? '', annualBadge => tiers.patch(i, { annualBadge }))}
                {field('Enlace mensual', plan.monthlyUrl ?? '', monthlyUrl => tiers.patch(i, { monthlyUrl }))}
                {field('Enlace anual', plan.annualUrl ?? '', annualUrl => tiers.patch(i, { annualUrl }))}
                {field('Precio mensual', plan.monthly, monthly => tiers.patch(i, { monthly }), true)}
                {field('Precio anual', plan.annual, annual => tiers.patch(i, { annual }), true)}
                {field('Moneda (código de tres letras)', plan.currency, currency => tiers.patch(i, { currency }))}
                {field('Texto del botón', plan.action, action => tiers.patch(i, { action }))}
              </div>
            </details>
          ))}
          <h3 className="pt-4 text-lg font-semibold">Beneficios</h3>
          {features.rows.map((row, i) => (
            <fieldset key={row.id} className="border-t border-neutral-300 py-3">
              <legend className="sr-only">{row.name}</legend>
              {field('Beneficio', row.name, name => features.patch(i, { name }))}
              <div className="mt-3 flex flex-wrap gap-5">
                {tiers.rows.map((plan, j) => (
                  <label key={j} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={row.included[j]} onChange={() => features.patch(i, {
                      included: row.included.map((value, k) => k === j ? !value : value),
                    })} />
                    {plan.name || 'Plan ' + (j + 1)}
                  </label>
                ))}
              </div>
              {features.controls(i)}
            </fieldset>
          ))}
          <button className={button} onClick={() => features.add({
            id: crypto.randomUUID(), name: '', included: tiers.rows.map(() => false),
          })}>Agregar beneficio</button>
          <h3 className="pt-4 text-lg font-semibold">Servicios independientes</h3>
          {field('Título de la sección', title, setTitle)}
          {extras.rows.map((service, i) => (
            <details key={service.id} className="rounded-xl border border-neutral-300 p-4">
              <summary className="cursor-pointer font-medium">{service.name || 'Servicio sin nombre'}{!service.visible && ' · Oculto'}</summary>
              <label className="my-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={service.visible} onChange={() => extras.patch(i, { visible: !service.visible })} />
                Mostrar en la vista previa y al publicar
              </label>
              <div className={grid}>
                {field('Nombre', service.name, name => extras.patch(i, { name }))}
                {field('Público', service.audience, audience => extras.patch(i, { audience }))}
                {field('Descripción', service.description, description => extras.patch(i, { description }))}
                {field('Precio, moneda y modalidad', service.price, price => extras.patch(i, { price }))}
                {field('Texto del botón', service.action, action => extras.patch(i, { action }))}
                {field('Enlace del servicio', service.url ?? '', url => extras.patch(i, { url }))}
                {service.id === 'education' && field('Enlace institucional', service.institutionUrl ?? '',
                  institutionUrl => extras.patch(i, { institutionUrl }))}
                {service.id === 'education' && field('Botón para instituciones', service.institution ?? '',
                  institution => extras.patch(i, { institution }))}
                <label className="text-sm">Icono
                  <select className={control} value={service.icon} onChange={event => extras.patch(i, { icon: event.target.value })}>
                    <option value="education">Educación</option>
                    <option value="business">Negocio</option>
                    <option value="award">Insignia</option>
                    <option value="ads">Publicidad</option>
                  </select>
                </label>
                <label className="text-sm sm:col-span-2">Entregables (uno por línea)
                  <textarea className={control} rows={3} value={service.items} onChange={event => extras.patch(i, { items: event.target.value })} />
                </label>
              </div>
              {extras.controls(i)}
            </details>
          ))}
          <button className={button} onClick={() => extras.add({
            id: crypto.randomUUID(), name: '', visible: true, audience: '', description: '',
            items: '', price: '', action: 'Solicitar servicio', icon: 'business',
          })}>Agregar servicio adicional</button>
        </div>
      )}
    </section>
  )
}
