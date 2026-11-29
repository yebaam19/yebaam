import { fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it, vi } from 'vitest'
import en from '../../../../../../messages/en/businesses.json'
import es from '../../../../../../messages/es/businesses.json'
import { formatProductPrice } from '../../../lib/format-product-price'
import type { MenuWithCategories, Product } from '../../../types'
import { ProductFormFields } from './ProductFormFields'

vi.mock('../../../actions/product.actions', () => ({ createProduct: vi.fn(), updateProduct: vi.fn() }))
vi.mock('../../../actions/menu.actions', () => ({ createMenuCategory: vi.fn() }))

const menus = [{ categories: [{ id: 'category', name: 'Lunch' }] }] as MenuWithCategories[]

function renderForm(locale: 'en' | 'es', editing: Product | null) {
  return render(
    <NextIntlClientProvider locale={locale} messages={{ businesses: locale === 'en' ? en : es }}>
      <ProductFormFields businessId="business" menus={menus} editing={editing} onCancel={vi.fn()} onSaved={vi.fn()} />
    </NextIntlClientProvider>,
  )
}

describe('product currency', () => {
  it('creates new products in USD', () => {
    renderForm('en', null)
    expect(screen.getByLabelText('Currency')).toHaveValue('USD')
    expect(screen.getByRole('spinbutton', { name: /Price/ })).toBeRequired()
  })

  it('retains a legacy COP price until the owner enters a new USD amount', () => {
    renderForm('es', { id: 'product', name: 'Soup', currency: 'COP', price: 15000 } as Product)
    const currency = screen.getByLabelText('Moneda')
    expect(currency).toHaveValue('COP')
    expect(screen.getByRole('spinbutton')).toHaveValue(15000)
    fireEvent.change(currency, { target: { value: 'USD' } })
    expect(screen.getByRole('spinbutton')).toHaveValue(null)
    expect(screen.getByRole('spinbutton')).toBeInvalid()
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '7.95' } })
    expect(screen.getByRole('spinbutton')).toBeValid()
  })

  it.each(['en', 'es'])('retains cents and identifies the actual currency in %s', (locale) => {
    const expected = (currency: string) =>
      new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' }).format(12.75)
    expect(formatProductPrice(12.75, 'USD', locale)).toBe(expected('USD'))
    expect(formatProductPrice(12.75, 'COP', locale)).toBe(expected('COP'))
    expect(formatProductPrice(12.75, null, locale)).toBe(expected('COP'))
  })
})
