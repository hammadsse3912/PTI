export type MoneyItem = { quantity: number; rate: number; taxRate?: number }

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function summarize(items: MoneyItem[], taxRate: number, discountRate = 0, discountAmount = 0, shippingAmount = 0) {
  const subtotal = round2(items.reduce((sum, item) => sum + round2(item.quantity * item.rate), 0))
  const percentDiscount = round2(Math.max(subtotal, 0) * ((Number(discountRate) || 0) / 100))
  const remaining = Math.max(0, round2(subtotal - percentDiscount))
  const fixedDiscount = round2(Math.min(Math.max(Number(discountAmount) || 0, 0), remaining))
  const discount = round2(percentDiscount + fixedDiscount)
  const taxable = round2(subtotal - discount)
  const share = subtotal === 0 ? 0 : taxable / subtotal
  const lineTaxed = items.some((item) => (item.taxRate ?? 0) > 0)
  const tax = lineTaxed
    ? round2(items.reduce((sum, item) => sum + round2(item.quantity * item.rate * share * ((item.taxRate ?? 0) / 100)), 0))
    : round2(taxable * ((Number(taxRate) || 0) / 100))
  const shipping = round2(Math.max(Number(shippingAmount) || 0, 0))
  return { subtotal, discount, taxable, tax, shipping, total: round2(taxable + tax + shipping) }
}
