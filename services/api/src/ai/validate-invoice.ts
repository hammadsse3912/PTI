import { summarize } from "../invoice/totals"

export type DraftItem = { description: string; quantity: number; rate: number; taxRate: number }

export type InvoiceDraft = {
  clientName: string
  currency: "USD" | "EUR"
  currencyExplicit: boolean
  taxRate: number
  taxExplicit: boolean
  discountRate: number
  discountAmount: number
  shippingAmount: number
  exchangeRate: number
  exchangeCurrency: "USD" | "EUR" | ""
  issuerName: string
  notes: string
  issueDate: string
  dueDate: string
  dueExplicit: boolean
  items: DraftItem[]
  warnings: string[]
}

export function validateInvoice(raw: unknown, input: { prompt: string; today: string; defaultCurrency: "USD" | "EUR"; defaultTaxRate: number; knownClients?: string[] }) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Qwen returned an unusable invoice.")
  }
  const extracted = raw as Record<string, unknown>
  if (!Array.isArray(extracted.items)) throw new Error("Qwen returned an unusable invoice.")

  const warnings = stringList(extracted.warnings)
  const items = cleanItems(extracted.items, warnings)
  const taxRate = clamp(numberValue(extracted.taxRate, input.defaultTaxRate), 0, 100)
  const discountRate = clamp(numberValue(extracted.discountRate, 0), 0, 100)
  const discountAmount = clamp(numberValue(extracted.discountAmount, 0), 0, 10_000_000)
  const shippingAmount = clamp(numberValue(extracted.shippingAmount, 0), 0, 10_000_000)
  const currency = extracted.currency === "EUR" || extracted.currency === "USD" ? extracted.currency : input.defaultCurrency
  const exchangeCurrency = extracted.exchangeCurrency === "USD" || extracted.exchangeCurrency === "EUR" ? extracted.exchangeCurrency : ""
  const clientName = text(extracted.clientName)
  const known = (input.knownClients ?? []).find((name) => name.toLowerCase() === clientName.toLowerCase())
  const clarifications: string[] = []
  if (!clientName) clarifications.push("Who should this invoice be billed to?")
  if (items.length === 0) clarifications.push("Which services or products should be billed, and at what price?")

  const result: InvoiceDraft = {
    clientName: known ?? clientName,
    currency,
    currencyExplicit: currency !== input.defaultCurrency || /[$€]|\b(?:usd|eur|dollars?|euros?)\b/i.test(input.prompt),
    taxRate,
    taxExplicit: extracted.taxRate !== undefined,
    discountRate,
    discountAmount,
    shippingAmount,
    exchangeRate: exchangeCurrency ? clamp(numberValue(extracted.exchangeRate, 0), 0, 1000) : 0,
    exchangeCurrency,
    issuerName: text(extracted.issuerName),
    notes: text(extracted.notes),
    issueDate: dateOr(extracted.issueDate, input.today),
    dueDate: dateOr(extracted.dueDate, input.today),
    dueExplicit: typeof extracted.dueDate === "string",
    items,
    warnings: [...new Set(warnings)],
  }
  return {
    needsClarification: clarifications.length > 0,
    clarifications,
    result,
    totals: summarize(items, taxRate, discountRate, discountAmount, shippingAmount),
  }
}

function cleanItems(value: unknown[], warnings: string[]) {
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return []
    const item = entry as Record<string, unknown>
    const description = text(item.description)
    const quantity = numberValue(item.quantity, Number.NaN)
    const rate = numberValue(item.rate, Number.NaN)
    const taxRate = clamp(numberValue(item.taxRate, 0), 0, 100)
    if (!description || !Number.isFinite(quantity) || quantity < 0 || quantity > 10_000) return []
    if (!Number.isFinite(rate) || rate === 0 || Math.abs(rate) > 10_000_000) return []
    if (quantity === 0) warnings.push(`${description} has a quantity of 0, so that line totals 0.`)
    if (rate < 0) warnings.push(`${description} is a credit.`)
    return [{ description, quantity, rate, taxRate }]
  })
}

function text(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 180) : ""
}

function stringList(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0).map((entry) => entry.trim())
}

function numberValue(value: unknown, fallback: number) {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : fallback
  return Number.isFinite(parsed) ? parsed : fallback
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function dateOr(value: unknown, fallback: string) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback
}
