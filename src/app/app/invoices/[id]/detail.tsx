"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { InvoiceEditor } from "@/components/invoice-editor"
import { usePageTitle } from "@/components/page-title"
import { draftFromInvoice } from "@/lib/draft"
import { planAllows } from "@/lib/plans"
import { deleteInvoice, saveInvoice, useWorkspaceState } from "@/lib/store"
import type { Draft, InvoiceStatus } from "@/lib/types"
import { activeBusiness, displayStatus } from "@/lib/workspace"
import { todayISO } from "@/lib/format"

export function InvoiceDetail({ id }: { id: string }) {
  const router = useRouter()
  const { state } = useWorkspaceState()
  const invoice = state?.invoices.find((item) => item.id === id)
  usePageTitle(invoice?.number ?? "Invoice")
  if (!state) return null
  if (!invoice) {
    return (
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Invoice not found</h1>
        <Link href="/app/invoices" className="mt-4 inline-block text-sm font-semibold text-pine">
          Back to invoices
        </Link>
      </div>
    )
  }

  const business = state.businesses.find((item) => item.id === invoice.businessId) ?? activeBusiness(state)
  const today = todayISO()
  const status = displayStatus(invoice, today)

  async function onSave(draft: Draft, next: InvoiceStatus) {
    const result = await saveInvoice(draft, next)
    return result.ok ? { ok: true as const } : result
  }

  const record = invoice
  async function remove() {
    if (!window.confirm(`Delete ${record.number}?`)) return
    const result = await deleteInvoice(record.id)
    if (result.ok) router.push("/app/invoices")
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/app/invoices" className="text-sm text-muted hover:text-ink">
            Invoices
          </Link>
          <h1 className="mt-1 font-serif text-4xl tracking-tight">{invoice.number}</h1>
        </div>
        <button type="button" className="btn btn-danger" onClick={() => void remove()}>
          Delete
        </button>
      </div>
      <InvoiceEditor
        key={invoice.updatedAt}
        initial={draftFromInvoice(invoice, state.clients)}
        warnings={[]}
        clients={state.clients}
        business={business}
        accent={planAllows(state.plan, "brand") ? business.accent : "#1c6b4a"}
        status={status}
        number={invoice.number}
        onSave={onSave}
      />
    </div>
  )
}
