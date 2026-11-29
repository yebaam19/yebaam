import { useState, type ReactElement } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import businesses from '../../../../../../messages/es/businesses.json'
import { businessAction } from '../../../lib/business-contact'
import { fireEvent, render as renderUI, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BusinessGallery } from './BusinessGallery'
import { BusinessPromosTab } from './BusinessPromosTab'
import { BusinessTabNav, type BusinessTab } from './BusinessTabNav'
import type { Business, MediaAsset, Promotion } from '../../../types'

vi.mock('./BusinessHero', () => ({ cfImageUrl: (id: string | null) => id ? '/foto.png' : null }))

function render(ui: ReactElement) {
  return renderUI(<NextIntlClientProvider locale="es" messages={{ businesses }}>{ui}</NextIntlClientProvider>)
}

describe('secciones del negocio', () => {
  it('abre la foto 13 y permite volver a la primera', () => {
    const assets = Array.from({ length: 13 }, (_, i) => ({
      id: String(i), cf_image_id: 'imagen', title: `Foto ${i + 1}`,
    })) as MediaAsset[]
    render(<BusinessGallery assets={assets} />)
    fireEvent.click(screen.getByRole('button', { name: /Foto 13/ }))
    expect(screen.getAllByText('Foto 13')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getAllByText('Foto 1')).toHaveLength(2)
  })

  it('presenta las acciones configuradas en las dos tarjetas y omite una incompleta', () => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true, value() { this.open = true },
    })
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true, value() { this.open = false },
    })
    const promotions = [1, 2, 3].map((i) => ({
      id: i.toString(), title: `Oferta ${i}`, cta_label: `Reservar ${i}`,
      cta_url: i === 3 ? null : `https://ejemplo.test/${i}`, status: 'ACTIVE',
    })) as Promotion[]
    render(<BusinessPromosTab businessName="Ejemplo" promotions={promotions} />)
    for (const id of [1, 2]) {
      expect(screen.queryByRole('link', { name: 'Continuar' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: `Reservar ${id}` }))
      expect(screen.getByRole('dialog', { name: 'Vas a salir de YEBAAM' })).toBeVisible()
      expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute('href', `https://ejemplo.test/${id}`)
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    }
    expect(screen.queryByRole('button', { name: 'Reservar 3' })).toBeNull()
  })

  it('usa el destino configurado o un canal de contacto válido', () => {
    const base = { whatsapp: 'incorrecto', email: 'hello@example.org' } as Business
    expect(businessAction({ ...base, action_kind: 'reserve', action_url: 'https://example.org/book' })).toEqual({
      kind: 'reserve', href: 'https://example.org/book',
    })
    expect(businessAction({ ...base, action_url: 'javascript:void(0)' })).toEqual({
      kind: 'contact', href: 'mailto:hello@example.org',
    })
    expect(businessAction({ ...base, email: null })).toBeNull()
    expect(businessAction({ ...base, whatsapp: '+1 (202) 555-0123', action_kind: 'order' })).toEqual({
      kind: 'order', href: 'https://wa.me/12025550123',
    })
  })

  it('activa y enfoca pestañas por teclado', () => {
    function Tabs() {
      const [active, setActive] = useState<BusinessTab>('menu')
      return <BusinessTabNav active={active} onChange={setActive} />
    }
    render(<Tabs />)
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Carta' }), { key: 'ArrowLeft' })
    const last = screen.getByRole('tab', { name: 'Datos útiles', selected: true })
    expect(last).toHaveFocus()
    fireEvent.keyDown(last, { key: 'Home' })
    expect(screen.getByRole('tab', { name: 'Carta', selected: true })).toHaveFocus()
  })

})
