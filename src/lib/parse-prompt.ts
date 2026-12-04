import { addDays, formatMoney, parseAmount, parseISODate, toISODate } from "@/lib/format"
import { summarize } from "@/lib/totals"
import type { Currency } from "@/lib/types"

const UNIT_SRC = "hours?|hrs?|days?|pages?|units?|sessions?|items?|projects?|bags?|tons?|tonnes?"
const MONEY_SRC = "(?:usd|eur|\\$|€)?\\s*\\d[\\d,]*(?:\\.\\d{1,2})?(?:\\s*(?:dollars?|euros?))?"

const MONTHS: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sept: 8,
  sep: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
}

export type ParsedItem = {
  description: string
  quantity: number
  rate: number
  taxRate: number
}

export type ParseResult = {
  clientName: string
  currency: Currency
  currencyExplicit: boolean
  taxRate: number
  taxExplicit: boolean
  discountRate: number
  discountAmount: number
  shippingAmount: number
  exchangeRate: number
  exchangeCurrency: Currency | ""
  issuerName: string
  notes: string
  issueDate: string
  dueDate: string
  dueExplicit: boolean
  items: ParsedItem[]
  warnings: string[]
}

type ParseOptions = {
  knownClients?: string[]
  defaultCurrency?: Currency
  defaultTaxRate?: number
  today?: string
}

export function parseInvoicePrompt(input: string, options: ParseOptions = {}): ParseResult {
  const today = options.today ?? toISODate(new Date())
  const fallbackCurrency = options.defaultCurrency ?? "USD"
  const fallbackTax = options.defaultTaxRate ?? 0
  const original = input.replace(/\s+/g, " ").trim()
  const warnings: string[] = []
  const notes: string[] = []

  const exchange = extractExchange(original)
  const currencySource = exchange.text
  const currency = detectCurrency(currencySource, fallbackCurrency)
  const currencyExplicit = currency !== fallbackCurrency || /[$€]|\b(?:usd|eur|dollars?|euros?)\b/i.test(currencySource)
  if (hasEur(currencySource) && hasUsd(currencySource)) {
    warnings.push(`This invoice uses one currency. Amounts were read as ${currency}.`)
  }
  const converted = conversionFor(exchange, currency)

  let text = currencySource
  const shipping = extractShipping(text)
  text = shipping.text
  const stated = extractStatedTotal(text)
  text = stated.text
  const discount = extractDiscount(text)
  text = discount.text

  const perLine = (text.match(/\bwith\s+\d+(?:\.\d+)?\s*%\s*(?:tax|vat|gst)\b/gi) ?? []).length >= 2
  const tax = perLine ? { taxRate: 0, explicit: true, text } : extractTax(text, fallbackTax)
  if (!tax.explicit && fallbackTax > 0) {
    warnings.push(`Tax rate taken from your business profile (${trimNumber(fallbackTax)}%).`)
  }
  if (!perLine) text = tax.text

  const issued = extractIssue(text, today)
  text = issued.text
  const due = extractDue(text, today)
  text = due.text
  if (!due.explicit) warnings.push("Due date set to 30 days, since the sentence didn't include one.")

  const parties = extractParties(text)
  const client = parties ?? extractClient(tidy(text), options.knownClients ?? [])
  text = tidy(client.text)
  if (!client.name) warnings.push("No client name found. Add one before saving.")
  if (parties?.issuer) {
    warnings.push("The sender name comes from the sentence. The address and payment details still come from your business profile.")
  }

  if (/\bpayment status\s+as\s+unpaid\b/i.test(original)) notes.push("Payment status: Unpaid.")
  if (/\breturning customer\b/i.test(original)) notes.push("Returning customer discount.")
  if (/\baround\b/i.test(original)) warnings.push("The amount is approximate. Confirm it before sending.")
  if (/\bsome products\b/i.test(original)) warnings.push("The products are not listed individually.")

  const items = extractItems(text)
  for (const item of items) {
    if (item.quantity === 0) warnings.push(`${item.description} has a quantity of 0, so that line totals ${formatMoney(0, currency)}.`)
    if (item.rate < 0) warnings.push(`${item.description} is a credit of ${formatMoney(Math.abs(item.rate), currency)}.`)
  }
  if (items.length === 0) warnings.push("No line items found. Add the work and the rate below.")
  if (items.some((item) => item.rate === 0 && item.quantity > 0)) {
    warnings.push("An hourly rate was not found for the hours listed.")
  }

  if (stated.amount > 0 && items.length > 0) {
    const totals = summarize(items, tax.taxRate, discount.discountRate, discount.discountAmount, shipping.amount)
    if (Math.abs(totals.total - stated.amount) > 0.009) {
      warnings.push(
        `The sentence asks for a final total of ${formatMoney(stated.amount, currency)}, but the lines come to ${formatMoney(totals.total, currency)}. The draft keeps the calculated total.`,
      )
    }
  }

  return {
    clientName: client.name,
    currency,
    currencyExplicit,
    taxRate: tax.taxRate,
    taxExplicit: tax.explicit,
    discountRate: discount.discountRate,
    discountAmount: discount.discountAmount,
    shippingAmount: shipping.amount,
    exchangeRate: converted.rate,
    exchangeCurrency: converted.currency,
    issuerName: parties?.issuer ?? "",
    notes: notes.join(" "),
    issueDate: issued.issueDate,
    dueDate: due.dueDate,
    dueExplicit: due.explicit,
    items,
    warnings,
  }
}

function detectCurrency(text: string, fallback: Currency): Currency {
  const eur = hasEur(text)
  const usd = hasUsd(text)
  if (eur && !usd) return "EUR"
  if (usd && !eur) return "USD"
  if (eur && usd) {
    const eurAt = text.search(/€|\beuros?\b|\beur\b/i)
    const usdAt = text.search(/\$|\bdollars?\b|\busd\b/i)
    return eurAt <= usdAt ? "EUR" : "USD"
  }
  return fallback
}

function hasEur(text: string) {
  return /€|\beuros?\b|\beur\b/i.test(text)
}

function hasUsd(text: string) {
  return /\$|\bdollars?\b|\busd\b/i.test(text)
}

function extractExchange(text: string) {
  const match = text.match(/\b(\d+(?:\.\d+)?)\s*(eur|€|usd|\$)\s*=\s*(\d+(?:\.\d+)?)\s*(eur|€|usd|\$)/i)
  if (!match) return { left: "USD" as Currency, right: "USD" as Currency, perLeft: 0, text }
  const leftAmount = Number(match[1])
  const rightAmount = Number(match[3])
  const left: Currency = /eur|€/i.test(match[2]) ? "EUR" : "USD"
  const right: Currency = /eur|€/i.test(match[4]) ? "EUR" : "USD"
  if (!leftAmount || !rightAmount || left === right) return { left, right, perLeft: 0, text }
  return { left, right, perLeft: rightAmount / leftAmount, text: cut(text, match) }
}

function conversionFor(exchange: { left: Currency; right: Currency; perLeft: number }, invoiceCurrency: Currency) {
  if (!exchange.perLeft) return { rate: 0, currency: "" as const }
  if (invoiceCurrency === exchange.left) return { rate: exchange.perLeft, currency: exchange.right }
  if (invoiceCurrency === exchange.right) return { rate: 1 / exchange.perLeft, currency: exchange.left }
  return { rate: 0, currency: "" as const }
}

function extractShipping(text: string) {
  const match = text.match(new RegExp(`\\b(${MONEY_SRC})\\s+shipping(?:\\s+charge)?\\b`, "i"))
  if (!match) return { amount: 0, text }
  const amount = parseAmount(match[1]).amount
  if (!Number.isFinite(amount) || amount <= 0) return { amount: 0, text }
  return { amount, text: cut(text, match) }
}

function extractStatedTotal(text: string) {
  const match = text.match(new RegExp(`\\b(?:make\\s+the\\s+)?(?:final|grand)\\s+total(?:\\s+of)?\\s+(${MONEY_SRC})`, "i"))
  if (!match) return { amount: 0, text }
  const amount = parseAmount(match[1]).amount
  if (!Number.isFinite(amount) || amount <= 0) return { amount: 0, text }
  return { amount, text: cut(text, match) }
}

function extractTax(text: string, fallback: number) {
  const exempt = text.match(/\b(?:no tax|tax[ -]?exempt|without tax|tax[ -]?free)\b/i)
  if (exempt) {
    return { taxRate: 0, explicit: true, text: cut(text, exempt) }
  }

  const percentFirst = text.match(/(?:\bplus\s+)?(\d+(?:\.\d+)?)\s*%\s*(?:[a-z]+\s+){0,2}(?:vat|tax|gst)\b/i)
  if (percentFirst) return { taxRate: Number(percentFirst[1]), explicit: true, text: cut(text, percentFirst) }

  const wordFirst = text.match(/\b(?:vat|tax|gst)\s*(?:of|at|is)?\s*(\d+(?:\.\d+)?)\s*%/i)
  if (wordFirst) return { taxRate: Number(wordFirst[1]), explicit: true, text: cut(text, wordFirst) }

  const plus = text.match(/\bplus\s+(\d+(?:\.\d+)?)\s*%/i)
  if (plus) return { taxRate: Number(plus[1]), explicit: true, text: cut(text, plus) }

  return { taxRate: fallback, explicit: false, text }
}

function extractIssue(text: string, today: string) {
  const named = text.match(
    /\b(?:invoice|issue|issued)\s+date\s*:\s*([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i,
  )
  if (!named) return { issueDate: today, text }
  const resolved = resolveNamedDate(named[1], Number(named[2]), named[3] ? Number(named[3]) : undefined, today)
  if (!resolved) return { issueDate: today, text }
  return { issueDate: resolved, text: cut(text, named) }
}

function extractDue(text: string, today: string) {
  const named = text.match(
    /\bdue(?:\s+date)?\s*:?\s+(?:on\s+|by\s+)?([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i,
  )
  if (named) {
    const resolved = resolveNamedDate(named[1], Number(named[2]), named[3] ? Number(named[3]) : undefined, today)
    if (resolved) return { dueDate: resolved, explicit: true, text: cut(text, named) }
  }

  const dueIn = text.match(/\b(?:due|payable)\s+(?:in|within)\s+(\d+)\s+days?\b/i)
  if (dueIn) return { dueDate: addDays(today, Number(dueIn[1])), explicit: true, text: cut(text, dueIn) }

  const net = text.match(/\bnet\s*-?\s*(\d+)\b/i)
  if (net) return { dueDate: addDays(today, Number(net[1])), explicit: true, text: cut(text, net) }

  return { dueDate: addDays(today, 30), explicit: false, text }
}

function resolveNamedDate(monthName: string, day: number, year: number | undefined, today: string) {
  const month = MONTHS[monthName.toLowerCase()]
  if (month === undefined || day < 1 || day > 31) return null
  const todayDate = parseISODate(today)
  const resolvedYear = year ?? todayDate.getFullYear()
  const date = new Date(resolvedYear, month, day)
  if (date.getMonth() !== month || date.getDate() !== day) return null
  let iso = toISODate(date)
  if (!year && iso < today) {
    const next = new Date(resolvedYear + 1, month, day)
    if (next.getMonth() !== month) return null
    iso = toISODate(next)
  }
  return iso
}

function extractClient(text: string, known: string[]) {
  const sorted = [...known].sort((a, b) => b.length - a.length)
  for (const name of sorted) {
    const re = new RegExp(`\\b${escapeRegExp(name)}\\b`, "i")
    if (re.test(text)) return { name, text: stripName(text, name) }
  }

  const groups = new Map<string, string[]>()
  for (const name of known) {
    const first = name.split(/\s+/)[0]
    if (first.length < 4) continue
    const key = first.toLowerCase()
    groups.set(key, [...(groups.get(key) ?? []), name])
  }
  for (const [first, names] of groups) {
    if (names.length !== 1) continue
    const re = new RegExp(`\\b${escapeRegExp(first)}\\b`, "i")
    if (re.test(text)) return { name: names[0], text: text.replace(re, " ") }
  }

  const personFrom = text.match(
    /\bfor\s+(?:patient\s+)?([A-Z][\p{L}'’-]+(?:\s+[A-Z][\p{L}'’-]+){0,3})\s+from\s+([A-Z][\p{L}\d'’&-]+(?:\s+[A-Z][\p{L}\d'’&-]+){0,4})/u,
  )
  if (personFrom) {
    const person = trimClient(personFrom[1])
    const company = trimClient(personFrom[2])
    const name = company ? `${person}, ${company}` : person
    return { name, text: stripName(stripName(text, company), person) }
  }

  const possessive = text.match(/\bfor\s+([A-Z][\p{L}]+['’]s(?:\s+[A-Za-z][\p{L}]+){1,5})/u)
  if (possessive) {
    const name = possessive[1]
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
    return { name, text: stripName(text, possessive[1]) }
  }

  const invoiceFor = text.match(
    /\binvoice\s+([A-Z][\p{L}\d'’.&-]*(?:\s+(?:&\s+)?[A-Z][\p{L}\d'’.&-]*){0,4})\s+for\b/u,
  )
  if (invoiceFor) {
    const name = trimClient(invoiceFor[1])
    return { name, text: stripName(text, name) }
  }

  const billed = text.match(
    /\b(?:for|to|bill(?:ing)?)\s+(?:(?:a|an|the|customer|client|guest|patron)\s+)*([A-Z][\p{L}\d'’.&-]*(?:\s+(?:&\s+)?[A-Z][\p{L}\d'’.&-]*){0,5})/u,
  )
  if (billed) {
    const name = trimClient(billed[1])
    if (name) return { name, text: stripName(text, name) }
  }

  return { name: "", text }
}

function trimClient(name: string) {
  let next = name.split(".")[0].trim()
  let previous = ""
  while (next !== previous) {
    previous = next
    next = next.replace(/\s+(?:At|Due|Plus|Net|For|With|And)$/g, "").trim()
  }
  return next
}

function stripName(text: string, name: string) {
  const escaped = escapeRegExp(name)
  return text
    .replace(new RegExp(`\\b(?:for|to|bill(?:ing)?|client|invoice)\\s+${escaped}\\b`, "ig"), " ")
    .replace(new RegExp(`\\b${escaped}\\b`, "ig"), " ")
}

function extractParties(text: string) {
  const match = text.match(
    /\bfrom\s+([A-Z][\p{L}\d'’&.-]+(?:\s+[A-Z][\p{L}\d'’&.-]+){0,6})\s+to\s+([A-Z][\p{L}\d'’&.-]+(?:\s+[A-Z][\p{L}\d'’&.-]+){0,6})/u,
  )
  if (!match) return null
  const issuer = trimClient(match[1])
  const name = trimClient(match[2])
  if (!issuer || !name) return null
  return { issuer, name, text: stripName(stripName(text, match[2]), match[1]) }
}

function extractDiscount(text: string) {
  const none = { discountRate: 0, discountAmount: 0, text }
  const percent =
    text.match(/\b(?:apply\s+|give\s+\w+\s+)?(\d+(?:\.\d+)?)\s*%\s*(?:[a-z]+\s+){0,2}(?:discount|off)\b(?:\s+and\s+calculate\s+the\s+final\s+total)?/i) ||
    text.match(/\bdiscount(?:\s+of|\s+at)?\s+(\d+(?:\.\d+)?)\s*%/i)
  if (percent) {
    const discountRate = Number(percent[1])
    if (!Number.isFinite(discountRate) || discountRate < 0 || discountRate > 100) return none
    return { discountRate, discountAmount: 0, text: cut(text, percent) }
  }

  const fixed =
    text.match(new RegExp(`\\b(?:apply\\s+)?(?:a\\s+)?(${MONEY_SRC})\\s+discount\\b`, "i")) ||
    text.match(new RegExp(`\\bdiscount(?:\\s+of)?\\s+(${MONEY_SRC})\\b`, "i"))
  if (!fixed) return none
  const discountAmount = parseAmount(fixed[1]).amount
  if (!Number.isFinite(discountAmount) || discountAmount <= 0) return none
  return { discountRate: 0, discountAmount, text: cut(text, fixed) }
}

function extractItems(text: string) {
  const numbered = parseNumberedItems(text)
  if (numbered.length > 0) return numbered

  const labeled = parseLabeledItem(text)
  if (labeled) return [labeled]

  const explicit = parseExplicitQuantity(text)
  if (explicit) return [explicit]

  const days = scanDayHours(text)
  if (days.length >= 2) return days

  const clauses = splitClauses(text)
  const fromClauses = clauses
    .map((clause) => parseClause(clause))
    .filter((item): item is ParsedItem => item !== null)
  const fromScan = scanQuantityRates(text)
  const fromLabels = scanLabeledRates(text)
  const fromTimes = scanTimesRates(text)
  const fromFlat = scanFlatPrices(text)
  const fromServices = scanServiceLines(text)
  const fromPricedFor = scanPricedFor(text)
  const best = [fromClauses, fromScan, fromLabels, fromTimes, fromFlat, fromServices, fromPricedFor].sort(
    (a, b) => b.length - a.length,
  )[0]
  if (best.length > 0) return best
  return fallbackItems(text)
}

function splitClauses(text: string) {
  const chunks = text.split(/\s*(?:\n|;|\s\+\s+)\s*/)
  const clauses: string[] = []
  for (const chunk of chunks) {
    const parts = chunk.split(/\s+(?:and|plus)\s+(?=\d+(?:\.\d+)?\s*(?:hours?|hrs?|days?|pages?|units?|sessions?|items?|projects?|x\b|×))/i)
    for (const part of parts) {
      const clause = tidy(part.replace(/^(?:and|plus)\s+/i, ""))
      if (clause) clauses.push(clause)
    }
  }
  return clauses
}

function parseNumberedItems(text: string) {
  const items: ParsedItem[] = []
  for (const part of text.split(/\s(?=\d+\.\s+)/)) {
    const body = part.replace(/^\d+\.\s+/, "")
    const match = body.match(
      new RegExp(
        `^(.+?)\\s*[-–—]\\s*(\\d+(?:\\.\\d+)?)\\s*(?:${UNIT_SRC})?\\s*(?:at|@)\\s*(${MONEY_SRC})(?:\\s*each)?`,
        "i",
      ),
    )
    if (!match) continue
    const item = makeItem(match[1].replace(/^items\s*:\s*/i, ""), Number(match[2]), match[3])
    if (item) items.push(item)
  }
  return items
}

function parseLabeledItem(text: string): ParsedItem | null {
  const rate = text.match(new RegExp(`\\b(?:rate|unit price|price)\\s*:\\s*(${MONEY_SRC})`, "i"))
  const service =
    text.match(/\b(?:the\s+)?(?:service|description|work)\s+is\s+(.+?)(?:\.|$)/i) ||
    text.match(/\b(?:service|description|work|item)\s*:\s*(.+?)(?:\.|$)/i)
  if (!rate || !service) return null
  const quantity = text.match(/\b(?:quantity|qty)\s*:\s*(\d+(?:\.\d+)?)/i)
  return makeItem(service[1], quantity ? Number(quantity[1]) : 1, rate[1])
}

function parseClause(raw: string): ParsedItem | null {
  const clause = tidy(raw)
    .replace(/[.]+$/g, "")
    .replace(/^(?:please\s+)?(?:create|make|draft|generate)\s+(?:an?\s+)?invoice\s+(?:for\s+)?/i, "")
    .replace(/^invoice\s+for\s+/i, "")
    .replace(/^for\s+/i, "")
    .trim()
  if (!clause) return null

  const withUnit = clause.match(
    new RegExp(
      `^(\\d+(?:\\.\\d+)?)\\s*(${UNIT_SRC})\\s+(?:of\\s+)?(.+?)\\s+(?:at|@)\\s*(${MONEY_SRC})(?:\\s*(?:per|an|a|/)\\s*\\w+)?$`,
      "i",
    ),
  )
  if (withUnit) return makeItem(withUnit[3], Number(withUnit[1]), withUnit[4])

  const multiplied = clause.match(
    new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*[x×]\\s+(.+?)\\s+(?:at|@)\\s*(${MONEY_SRC})$`, "i"),
  )
  if (multiplied) return makeItem(multiplied[2], Number(multiplied[1]), multiplied[3])

  const counted = clause.match(
    new RegExp(
      `^(?:(.+?)\\s*[,:]\\s*)?(\\d+(?:\\.\\d+)?)\\s*(${UNIT_SRC})\\s+(?:at|@)\\s*(${MONEY_SRC})(?:\\s*each)?$`,
      "i",
    ),
  )
  if (counted) {
    const description = counted[1] || unitLabel(counted[3])
    return makeItem(description, Number(counted[2]), counted[4])
  }

  const flatLead = clause.match(new RegExp(`^(.+?)\\s+flat fee(?:\\s+of)?\\s+(${MONEY_SRC})$`, "i"))
  if (flatLead) return makeItem(flatLead[1], 1, flatLead[2])

  const flat = clause.match(new RegExp(`^flat fee(?:\\s+of)?\\s+(${MONEY_SRC})(?:\\s+for\\s+(.+))?$`, "i"))
  if (flat) return makeItem(flat[2] || "Flat fee", 1, flat[1])

  const rated = clause.match(new RegExp(`^(.+?)\\s+(?:at|@|for)\\s*(${MONEY_SRC})$`, "i"))
  if (rated) return makeItem(rated[1], 1, rated[2])

  const priced = clause.match(new RegExp(`^(.+?)\\s*,\\s*(${MONEY_SRC})$`, "i"))
  if (priced) return makeItem(priced[1], 1, priced[2])

  const moneyFirst = clause.match(new RegExp(`^(${MONEY_SRC})\\s+(?:for\\s+)?(.+)$`, "i"))
  if (moneyFirst) return makeItem(moneyFirst[2], 1, moneyFirst[1])

  return null
}

function scanLabeledRates(text: string) {
  const expression = new RegExp(
    `(?:^|[.])\\s*([A-Z][^.:]{1,80}?)\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*(${UNIT_SRC})\\s+(?:at|@)\\s*(-?\\s*${MONEY_SRC})(?:\\s*(?:per|an|a|/)\\s*\\w+)?`,
    "g",
  )
  return [...text.matchAll(expression)]
    .map((match) => makeItem(match[1], Number(match[2]), match[4]))
    .filter((item): item is ParsedItem => item !== null)
}

function scanTimesRates(text: string) {
  const expression = new RegExp(
    `(?:^|[-•]|\\.)\\s*([A-Z][^.:]{1,60}?)\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*[x×]\\s*(${MONEY_SRC})`,
    "g",
  )
  return [...text.matchAll(expression)]
    .map((match) => makeItem(match[1], Number(match[2]), match[3]))
    .filter((item): item is ParsedItem => item !== null)
}

function scanServiceLines(text: string) {
  const strictMoney = "-?\\s*(?:(?:usd|eur|\\$|€)\\s*\\d[\\d,]*(?:\\.\\d{1,2})?|\\d[\\d,]*(?:\\.\\d{1,2})?\\s*(?:dollars?|euros?))"
  const expression = new RegExp(
    `(?:^|[-•]|\\.|(?<=\\s))\\s*([A-Z][^.:]{1,80}?)\\s*:\\s*(?:(\\d+(?:\\.\\d+)?)\\s*(${UNIT_SRC})\\s+(?:at|@)\\s*(-?\\s*${MONEY_SRC})(?:\\s*(?:each|(?:per|an|a|/)\\s*\\w+))?|(${strictMoney}))(?:\\s+with\\s+(\\d+(?:\\.\\d+)?)\\s*%\\s*(?:tax|vat|gst)\\b)?`,
    "g",
  )
  return [...text.matchAll(expression)]
    .map((match) => {
      const item = match[2] ? makeItem(match[1], Number(match[2]), match[4]) : makeItem(match[1], 1, match[5])
      const taxRate = Number(match[6] ?? 0)
      return item && taxRate > 0 ? { ...item, taxRate } : item
    })
    .filter((item): item is ParsedItem => item !== null)
}

function scanPricedFor(text: string) {
  const expression = new RegExp(`\\b([a-z]+(?:\\s+[a-z]+){0,1})\\s+for\\s+(${MONEY_SRC})`, "gi")
  return [...text.matchAll(expression)]
    .map((match) => makeItem(match[1].replace(/^(?:and|plus)\s+/i, ""), 1, match[2]))
    .filter((item): item is ParsedItem => item !== null)
}

function scanDayHours(text: string) {
  const expression =
    /(?:^|[-•.]|(?<=\s))\s*(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s*:\s*(\d+(?:\.\d+)?)\s*hours?\b/gi
  const rateMatch = text.match(new RegExp(`\\bhourly rate(?:\\s+is)?\\s+(${MONEY_SRC})`, "i"))
  const rate = rateMatch ? parseAmount(rateMatch[1]).amount : 0
  const days = [...text.matchAll(expression)]
  if (days.length < 2) return []
  return days
    .map((match) => (rate > 0 ? makeItem(match[1], Number(match[2]), String(rate)) : null))
    .filter((item): item is ParsedItem => item !== null)
}

function parseExplicitQuantity(text: string) {
  const match = text.match(
    new RegExp(
      `\\b([A-Z][\\p{L}\\s]{1,40}?)\\s*,\\s*quantity\\s+(\\d+(?:\\.\\d+)?)\\s*,\\s*unit price\\s+(-?\\s*${MONEY_SRC})`,
      "iu",
    ),
  )
  if (!match) return null
  return makeItem(match[1], Number(match[2]), match[3])
}

function fallbackItems(text: string) {
  const service = text.match(/\bfor\s+([a-z][\p{L}\s]{2,80}?services?)\b/iu)
  const total = text.match(new RegExp(`\\b(?:the\\s+)?total(?:\\s+amount)?\\s+is\\s+(${MONEY_SRC})`, "i"))
  if (service && total) {
    const item = makeItem(service[1], 1, total[1])
    return item ? [item] : []
  }
  const around = text.match(new RegExp(`\\baround\\s+(${MONEY_SRC})`, "i"))
  if (around && /\bsome products\b/i.test(text)) {
    const item = makeItem("Products", 1, around[1])
    return item ? [item] : []
  }
  const subtotal = text.match(new RegExp(`\\bsubtotal of\\s+(${MONEY_SRC})`, "i"))
  if (subtotal) {
    const item = makeItem("Services", 1, subtotal[1])
    return item ? [item] : []
  }
  return []
}

function scanFlatPrices(text: string) {
  const money = "(?:usd|eur|\\$|€)\\s*\\d[\\d,]*(?:\\.\\d{1,2})?|\\d[\\d,]*(?:\\.\\d{1,2})?\\s*(?:dollars?|euros?)"
  const expression = new RegExp(`(?:^|[-•]|\\.)\\s*([A-Z][^.:]{1,80}?)\\s*:\\s*(${money})`, "g")
  return [...text.matchAll(expression)]
    .map((match) => makeItem(match[1], 1, match[2]))
    .filter((item): item is ParsedItem => item !== null)
}

function scanQuantityRates(text: string) {
  const expression = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*(${UNIT_SRC})\\s+(?:of\\s+)?(.+?)\\s+(?:at|@)\\s*(${MONEY_SRC})(?:\\s*(?:per|an|a|/)\\s*\\w+)?`,
    "gi",
  )
  return [...text.matchAll(expression)]
    .map((match) => makeItem(match[3], Number(match[1]), match[4]))
    .filter((item): item is ParsedItem => item !== null)
}

function makeItem(description: string, quantity: number, moneyRaw: string, taxRate = 0): ParsedItem | null {
  const { amount } = parseAmount(moneyRaw)
  const clean = cleanDesc(description)
  if (!clean || clean.length > 180) return null
  if (!Number.isFinite(quantity) || quantity < 0 || quantity > 10000) return null
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 10_000_000) return null
  return { description: clean, quantity, rate: amount, taxRate }
}

function cleanDesc(input: string) {
  let text = input.replace(/\s+/g, " ").trim()
  text = text.replace(/^[-•]\s*/, "")
  text = text.replace(/^(?:of|for|a|an|the)\s+/i, "")
  text = text.replace(/[.,:;]+$/g, "")
  text = text.replace(/\s+(?:at|@)$/i, "")
  text = text.trim()
  if (!text) return ""
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function unitLabel(unit: string) {
  const value = unit.toLowerCase()
  if (/^hrs?$|^hours?$/.test(value)) return "Hours"
  if (/^days?$/.test(value)) return "Days"
  if (/^pages?$/.test(value)) return "Pages"
  if (/^sessions?$/.test(value)) return "Sessions"
  if (/^projects?$/.test(value)) return "Project"
  return "Units"
}

function tidy(text: string) {
  return text
    .replace(/\s+/g, " ")
    .replace(/(?:\s*,\s*){2,}/g, ", ")
    .replace(/\s+,/g, ",")
    .replace(/(?:,\s*)?\b(?:plus|and)\b(?=\s*(?:,|$))/gi, " ")
    .replace(/,\s*$/g, "")
    .replace(/^\s*,\s*/g, "")
    .trim()
}

function cut(text: string, match: RegExpMatchArray) {
  if (match.index === undefined) return text
  return tidy(`${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`)
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function trimNumber(value: number) {
  return Number.isInteger(value) ? String(value) : String(value)
}
