import Link from "next/link"
import { StatusPill } from "@/components/status-pill"
import { formatDisplay, formatMoney } from "@/lib/format"
import { summarize } from "@/lib/totals"
import type { Client, Invoice } from "@/lib/types"
import { displayStatus } from "@/lib/workspace"

export function InvoiceTable({
  invoices,
  clients,
  today,
}: {
  invoices: Invoice[]
  clients: Client[]
  today: string
}) {
  if (invoices.length === 0) {
    return <p className="border border-dashed border-line px-4 py-8 text-sm text-muted">No invoices in this view.</p>
  }

  return (
    <div className="overflow-hidden border border-line bg-sheet">
      <div className="hidden grid-cols-[6.5rem_minmax(0,1.4fr)_6.5rem_6.5rem_6rem_7rem] gap-3 border-b border-line px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted sm:grid">
        <span>Number</span>
        <span>Client</span>
        <span>Issued</span>
        <span>Due</span>
        <span>Status</span>
        <span className="text-right">Total</span>
      </div>
      <ul>
        {invoices.map((invoice) => {
          const client = clients.find((item) => item.id === invoice.clientId)
          const status = displayStatus(invoice, today)
          const total = summarize(invoice.items, invoice.taxRate, invoice.discountRate, invoice.discountAmount, invoice.shippingAmount).total
          return (
            <li key={invoice.id} className="border-b border-line last:border-b-0">
              <Link
                href={`/app/invoices/${invoice.id}`}
                className="grid gap-1 px-4 py-3 hover:bg-paper sm:grid-cols-[6.5rem_minmax(0,1.4fr)_6.5rem_6.5rem_6rem_7rem] sm:items-center sm:gap-3"
              >
                <span className="font-medium">{invoice.number}</span>
                <span className="truncate">{client?.name ?? "Unknown client"}</span>
                <span className="text-sm text-muted">{formatDisplay(invoice.issueDate)}</span>
                <span className="text-sm text-muted">{formatDisplay(invoice.dueDate)}</span>
                <StatusPill status={status} />
                <span className="text-right tabular-nums sm:text-right">{formatMoney(total, invoice.currency)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
