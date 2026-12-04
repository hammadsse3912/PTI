"use client"

import Link from "next/link"
import { useState } from "react"
import { InvoiceTable } from "@/components/invoice-table"
import { usePageTitle } from "@/components/page-title"
import { todayISO } from "@/lib/format"
import { useWorkspaceState } from "@/lib/store"
import { displayStatus, invoicesForActive, sortInvoices } from "@/lib/workspace"

const filters = ["all", "draft", "sent", "overdue", "paid"] as const

export default function InvoicesPage() {
  usePageTitle("Invoices")
  const { state } = useWorkspaceState()
  const [filter, setFilter] = useState<(typeof filters)[number]>("all")
  const [query, setQuery] = useState("")
  if (!state) return null

  const today = todayISO()
  const needle = query.trim().toLowerCase()
  const invoices = sortInvoices(invoicesForActive(state)).filter((invoice) => {
    const status = displayStatus(invoice, today)
    if (filter !== "all" && status !== filter) return false
    if (!needle) return true
    const client = state.clients.find((item) => item.id === invoice.clientId)?.name ?? ""
    const descriptions = invoice.items.map((item) => item.description).join(" ")
    return `${invoice.number} ${client} ${descriptions}`.toLowerCase().includes(needle)
  })

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tight">Invoices</h1>
          <p className="mt-2 text-muted">Drafts, sent work, and what’s been paid.</p>
        </div>
        <Link href="/app/compose" className="btn btn-primary">
          New invoice
        </Link>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {filters.map((item) => (
          <button
            key={item}
            type="button"
            className={`rounded-full px-3 py-1.5 text-sm capitalize ${filter === item ? "bg-ink text-paper" : "border border-line"}`}
            onClick={() => setFilter(item)}
          >
            {item === "all" ? "All" : item}
          </button>
        ))}
        <label className="ml-auto">
          <span className="sr-only">Search invoices</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            className="rounded-md border border-line bg-white px-3 py-1.5 text-sm"
          />
        </label>
      </div>
      <div className="mt-4">
        <InvoiceTable invoices={invoices} clients={state.clients} today={today} />
      </div>
    </div>
  )
}
