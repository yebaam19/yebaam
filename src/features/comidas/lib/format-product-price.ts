/** An absent currency on a historical product predates USD entry and meant COP. */
export function formatProductPrice(amount: number, currency: string | null | undefined, locale: string) {
  const code = currency?.trim().toUpperCase() || 'COP'
  if (!/^[A-Z]{3}$/.test(code)) return new Intl.NumberFormat(locale).format(amount)
  return new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay: 'code' }).format(amount)
}
