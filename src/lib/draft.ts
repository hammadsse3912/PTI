import { addDays, todayISO } from "@/lib/format"
import { parseInvoicePrompt, type ParseResult } from "@/lib/parse-prompt"
import type { Business, Client, Draft, Invoice, Workspace } from "@/lib/types"
import { uid } from "@/lib/uid"
import { activeBusiness } from "@/lib/workspace"

export function interpretPrompt(prompt: string, state: Workspace, today = todayISO()) {
  const business = activeBusiness(state)
  const result = parseInvoicePrompt(prompt, {
    knownClients: state.clients.map((client) => client.name),
    defaultCurrency: business.defaultCurrency,
    defaultTaxRate: business.defaultTaxRate,
    today,
  })
  return { result, draft: toDraft(result, business, state.clients, prompt) }
}

export function toDraft(result: ParseResult, business: Business, clients: Client[], prompt: string): Draft {
  const match = clients.find((client) => client.name.toLowerCase() === result.clientName.toLowerCase())
  const items =
    result.items.length > 0
      ? result.items.map((item) => ({ ...item, id: uid("li") }))
      : [{ id: uid("li"), description: "", quantity: 1, rate: 0, taxRate: 0 }]

  return {
    businessId: business.id,
    clientId: match?.id ?? null,
    clientName: result.clientName,
    currency: result.currencyExplicit ? result.currency : (match?.currency ?? result.currency),
    currencyLocked: result.currencyExplicit,
    taxRate: result.taxRate,
    discountRate: result.discountRate,
    discountAmount: result.discountAmount,
    shippingAmount: result.shippingAmount,
    exchangeRate: result.exchangeRate,
    exchangeCurrency: result.exchangeCurrency,
    issuerName: result.issuerName,
    issueDate: result.issueDate,
    dueDate: result.dueDate,
    items,
    notes: result.notes,
    prompt,
  }
}

export function draftFromInvoice(invoice: Invoice, clients: Client[]): Draft {
  const client = clients.find((item) => item.id === invoice.clientId)
  return {
    id: invoice.id,
    businessId: invoice.businessId,
    clientId: invoice.clientId,
    clientName: client?.name ?? "",
    currency: invoice.currency,
    currencyLocked: true,
    taxRate: invoice.taxRate,
    discountRate: invoice.discountRate,
    discountAmount: invoice.discountAmount,
    shippingAmount: invoice.shippingAmount,
    exchangeRate: invoice.exchangeRate,
    exchangeCurrency: invoice.exchangeCurrency,
    issuerName: invoice.issuerName,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    items: invoice.items.map((item) => ({ ...item })),
    notes: invoice.notes,
    prompt: invoice.prompt,
  }
}

export function blankDraft(business: Business, today = todayISO()): Draft {
  return {
    businessId: business.id,
    clientId: null,
    clientName: "",
    currency: business.defaultCurrency,
    currencyLocked: false,
    taxRate: business.defaultTaxRate,
    discountRate: 0,
    discountAmount: 0,
    shippingAmount: 0,
    exchangeRate: 0,
    exchangeCurrency: "",
    issuerName: "",
    issueDate: today,
    dueDate: addDays(today, 30),
    items: [{ id: uid("li"), description: "", quantity: 1, rate: 0, taxRate: 0 }],
    notes: "",
  }
}
