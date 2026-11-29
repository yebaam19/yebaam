import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BusinessGallery } from './BusinessGallery'
import { BusinessPromosTab } from './BusinessPromosTab'
import { BusinessTabNav, type BusinessTab } from './BusinessTabNav'
import { HeroCategoryChips } from '../hero/HeroCategoryChips'
import type { MediaAsset, Promotion } from '../../../types'

vi.mock('./BusinessHero', () => ({ cfImageUrl: (id: string | null) => id ? '/foto.png' : null }))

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
    const promotions = [1, 2, 3].map((i) => ({
      id: i.toString(), title: `Oferta ${i}`, cta_label: `Reservar ${i}`,
      cta_url: i === 3 ? null : `https://ejemplo.test/${i}`, status: 'ACTIVE',
    })) as Promotion[]
    render(<BusinessPromosTab businessName="Ejemplo" promotions={promotions} />)
    expect(screen.getByRole('link', { name: 'Reservar 1' })).toHaveAttribute('href', 'https://ejemplo.test/1')
    expect(screen.getByRole('link', { name: 'Reservar 2' })).toHaveAttribute('href', 'https://ejemplo.test/2')
    expect(screen.queryByRole('link', { name: 'Reservar 3' })).toBeNull()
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

  it('ofrece un enlace nativo de categoría Café', () => {
    render(<HeroCategoryChips />)
    expect(screen.getByRole('link', { name: 'Ver negocios de Café' })).toHaveAttribute('href', '/negocios?q=cafe')
  })
})
