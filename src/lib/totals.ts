import { round2 } from "@/lib/format"
import type { Currency, LineItem } from "@/lib/types"

export function lineAmount(item: Pick<LineItem, "quantity" | "rate">) {
  return round2(item.quantity * item.rate)
}

export function summarize(
  items: (Pick<LineItem, "quantity" | "rate"> & { taxRate?: number })[],
  taxRate: number,
  discountRate = 0,
  discountAmount = 0,
  shippingAmount = 0,
) {
  const subtotal = round2(items.reduce((sum, item) => sum + lineAmount(item), 0))
  const percentDiscount = round2(Math.max(subtotal, 0) * ((Number(discountRate) || 0) / 100))
  const remaining = Math.max(0, round2(subtotal - percentDiscount))
  const fixedDiscount = round2(Math.min(Math.max(Number(discountAmount) || 0, 0), remaining))
  const discount = round2(percentDiscount + fixedDiscount)
  const taxable = round2(subtotal - discount)
  const share = subtotal === 0 ? 0 : taxable / subtotal
  const lineTaxed = items.some((item) => (item.taxRate ?? 0) > 0)
  const tax = lineTaxed
    ? round2(items.reduce((sum, item) => sum + round2(lineAmount(item) * share * ((item.taxRate ?? 0) / 100)), 0))
    : round2(taxable * ((Number(taxRate) || 0) / 100))
  const shipping = round2(Math.max(Number(shippingAmount) || 0, 0))
  return { subtotal, discount, taxable, tax, shipping, total: round2(taxable + tax + shipping) }
}

export function emptyTotals(): Record<Currency, number> {
  return { USD: 0, EUR: 0 }
}
