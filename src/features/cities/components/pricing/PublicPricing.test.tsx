import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { template } from '@/features/admin/components/cities/pricing/catalog'
import { requestPricing } from '../../actions/pricing.actions'
import { PublicPricing } from './PublicPricing'

vi.mock('../../actions/pricing.actions', () => ({ requestPricing: vi.fn() }))

it('shows institutional fields in the demo without accepting or sending personal data', () => {
  const { container } = render(<PublicPricing demo catalog={template} />)
  const dialog = container.querySelector('dialog')!
  dialog.showModal = () => { dialog.open = true }
  fireEvent.click(screen.getByText('Solicitar convenio institucional'))
  expect(screen.getByLabelText('Institución educativa')).toBeDisabled()
  expect(screen.getByLabelText('Correo institucional')).toBeDisabled()
  const submit = screen.getByText('Solicitar convenio')
  expect(submit).toBeDisabled()
  fireEvent.submit(submit.closest('form')!)
  expect(requestPricing).not.toHaveBeenCalled()
})

it('still requires sign-in for a real publication', () => {
  render(<PublicPricing cityId="city" slug="bogota" registered={false} revision={1} catalog={template} />)
  expect(screen.getByText('Inicia sesión para enviar tu solicitud')).toHaveAttribute(
    'href', '/login?redirect=%2Fcities%2Fbogota%2Fplanes',
  )
  expect(screen.queryByLabelText('Correo de contacto')).toBeNull()
})

it('starts without prices, marketing claims or assigned benefits', () => {
  expect(template.benefits).toEqual([])
  for (const plan of template.plans) {
    expect(plan).toMatchObject({ monthly: '', annual: '', currency: '', description: '', badge: '' })
  }
  for (const service of template.services) expect(service.price).toBe('')
})

it('does not advertise prices or a free tier in the demo', () => {
  render(<PublicPricing demo catalog={template} />)
  const comparison = screen.getByRole('region', { name: 'Comparación de planes' })
  expect(comparison).not.toHaveTextContent(/Gratis|\bCOP\b|\d|Por definir/i)
  fireEvent.click(screen.getByRole('button', { name: 'Anual' }))
  expect(comparison).not.toHaveTextContent(/Gratis|\bCOP\b|\d|Por definir/i)
  expect(screen.queryByText('Cotizar')).toBeNull()
})
