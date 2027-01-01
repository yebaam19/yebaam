import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CityPricingTab } from './CityPricingTab'

import { template } from './catalog'
import { publishPricing, savePricing } from '@/features/admin/actions/city-pricing.actions'

vi.mock('@/features/admin/actions/city-pricing.actions', () => ({ savePricing: vi.fn(), publishPricing: vi.fn() }))

const initial = { revision: 0, catalog: template }

it('updates the annual preview without changing the template for another city', () => {
  const { rerender } = render(<CityPricingTab initial={initial} cityId="city" key="a" cityName="Bogotá" />)
  fireEvent.change(screen.getAllByLabelText('Precio anual')[1], { target: { value: '0' } })
  fireEvent.click(screen.getAllByLabelText('Mostrar en la vista previa y al publicar')[1])
  fireEvent.click(screen.getByText('Agregar servicio adicional'))
  const service = screen.getByText('Servicio sin nombre').closest('details')!
  fireEvent.change(within(service).getByLabelText('Nombre'), { target: { value: 'Nuevo servicio' } })
  fireEvent.click(screen.getByText('Ver vista previa'))
  expect(screen.queryByText('Autenticación de negocios')).toBeNull()
  expect(screen.getByText('Nuevo servicio')).toBeVisible()
  expect(screen.queryByText('Gratis')).toBeNull()
  fireEvent.click(screen.getByText('Anual'))
  expect(screen.getByText('Gratis')).toBeVisible()
  expect(screen.getByText('Solicitar convenio institucional')).toBeDisabled()
  rerender(<CityPricingTab initial={initial} cityId="city" key="b" cityName="Cali" />)
  fireEvent.click(screen.getByText('Ver vista previa'))
  expect(screen.getByText('Autenticación de negocios')).toBeVisible()
  expect(screen.queryByText('Nuevo servicio')).toBeNull()
  fireEvent.click(screen.getByText('Anual'))
  expect(screen.queryByText('Gratis')).toBeNull()
})

it('keeps plan assignments when benefits move', () => {
  render(<CityPricingTab initial={initial} cityId="city" cityName="Cali" />)
  for (const [index, name] of ['Primero', 'Segundo'].entries()) {
    fireEvent.click(screen.getByText('Agregar beneficio'))
    fireEvent.change(screen.getAllByLabelText('Beneficio')[index], { target: { value: name } })
  }
  const row = within(screen.getByRole('group', { name: 'Segundo' }))
  fireEvent.click(row.getByLabelText('Básico'))
  fireEvent.click(row.getByText('Subir'))
  fireEvent.click(screen.getByText('Ver vista previa'))
  const basic = within(screen.getAllByRole('article')[0])
  const first = basic.getAllByText(/incluido/i)[0]
  expect(first.parentElement).toHaveTextContent('Incluido: Segundo')
})

it('saves once and preserves edits on a revision conflict', async () => {
  vi.mocked(savePricing).mockResolvedValueOnce({ revision: 1 }).mockResolvedValueOnce({ error: 'Conflicto' })
  render(<CityPricingTab initial={initial} cityId="city" cityName="Cali" />)
  const save = screen.getByText('Guardar borrador')
  fireEvent.click(save)
  expect(await screen.findByText('Borrador guardado')).toBeVisible()
  expect(save).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Título de la sección'), { target: { value: 'Opciones' } })
  fireEvent.click(save)
  expect(await screen.findByRole('alert')).toHaveTextContent('Conflicto')
  expect(savePricing).toHaveBeenLastCalledWith({ cityId: 'city', revision: 1, catalog: { ...template, title: 'Opciones' } })
  expect(screen.getByDisplayValue('Opciones')).toBeVisible()
})

it('requires a saved revision and explicit confirmation before publishing', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.mocked(publishPricing).mockResolvedValue(true)
  try {
    render(<CityPricingTab initial={{ ...initial, revision: 2 }} cityId="city" cityName="Bogotá" />)
    const publish = screen.getByText('Publicar tarifas')
    fireEvent.click(publish)
    expect(publishPricing).not.toHaveBeenCalled()
    fireEvent.click(publish)
    expect(await screen.findByText('Retirar publicación')).toBeVisible()
    expect(publishPricing).toHaveBeenCalledWith('city', 2, true)
    expect(screen.getByText('Actualizar publicación')).toBeDisabled()
  } finally {
    confirm.mockRestore()
  }
})

it('opens in edit mode and previews only the configured frequency', () => {
  render(<CityPricingTab initial={initial} cityId="city" cityName="Cali" />)
  for (const select of screen.getAllByLabelText('Frecuencia disponible')) {
    fireEvent.change(select, { target: { value: 'annual' } })
  }
  fireEvent.change(screen.getAllByLabelText('Etiqueta de ahorro anual')[0], { target: { value: 'Solo este año' } })
  fireEvent.click(screen.getByText('Ver vista previa'))
  expect(screen.queryByText('Mensual')).toBeNull()
  expect(screen.getByText('Solo este año')).toBeVisible()
})
