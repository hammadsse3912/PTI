import { monthKeyFromTimestamp } from "@/lib/format"
import { PLAN_LIMITS } from "@/lib/plans"
import type { DisplayStatus, Invoice, Workspace } from "@/lib/types"

export function activeBusiness(state: Workspace) {
  return state.businesses.find((business) => business.id === state.activeBusinessId) ?? state.businesses[0]
}

export function invoicesForActive(state: Workspace) {
  const business = activeBusiness(state)
  return state.invoices.filter((invoice) => invoice.businessId === business.id)
}

export function displayStatus(invoice: Invoice, today: string): DisplayStatus {
  if (invoice.status === "sent" && invoice.dueDate < today) return "overdue"
  return invoice.status
}

export function sortInvoices(invoices: Invoice[]) {
  return [...invoices].sort((a, b) => {
    if (a.issueDate === b.issueDate) return b.createdAt.localeCompare(a.createdAt)
    return a.issueDate < b.issueDate ? 1 : -1
  })
}

export function nextInvoiceNumber(invoices: Invoice[]) {
  const max = invoices.reduce((highest, invoice) => {
    const value = Number(invoice.number.replace(/[^\d]/g, ""))
    return Number.isFinite(value) ? Math.max(highest, value) : highest
  }, 1040)
  return `PTI-${max + 1}`
}

export function allowance(state: Workspace, now = new Date()) {
  const limit = PLAN_LIMITS[state.plan].invoicesPerMonth
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const used = state.invoices.filter((invoice) => monthKeyFromTimestamp(invoice.createdAt) === month).length
  return {
    used,
    limit,
    ok: used < limit,
  }
}
