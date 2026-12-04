"use client"

import Link from "next/link"
import { useState } from "react"
import { InvoiceTable } from "@/components/invoice-table"
import { usePageTitle } from "@/components/page-title"
import { formatCompact, formatMoney, lastMonths, todayISO } from "@/lib/format"
import { planAllows } from "@/lib/plans"
import { useWorkspaceState } from "@/lib/store"
import { summarize } from "@/lib/totals"
import type { Currency, Invoice } from "@/lib/types"
import { activeBusiness, displayStatus, invoicesForActive, sortInvoices } from "@/lib/workspace"

export default function DashboardPage() {
  usePageTitle("Dashboard")
  const { state } = useWorkspaceState()
  const [currency, setCurrency] = useState<Currency | null>(null)
  if (!state) return null

  const today = todayISO()
  const business = activeBusiness(state)
  const invoices = invoicesForActive(state)
  const selected = currency ?? business.defaultCurrency
  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"
  const first = state.ownerName.split(" ")[0]
  const open = invoices.filter((invoice) => {
    const status = displayStatus(invoice, today)
    return status === "sent" || status === "overdue"
  })

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{business.name}</p>
          <h1 className="mt-1 font-serif text-4xl tracking-tight md:text-5xl">
            {greeting}, {first}.
          </h1>
          <p className="mt-2 text-muted">
            {open.length === 0 ? "Nothing is waiting on a client." : `${open.length} open ${open.length === 1 ? "invoice" : "invoices"}.`}
          </p>
        </div>
        <Link href="/app/compose" className="btn btn-primary">
          New invoice
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Outstanding" invoices={invoices} today={today} currency={business.defaultCurrency} kind="open" />
        <Stat label="Overdue" invoices={invoices} today={today} currency={business.defaultCurrency} kind="overdue" />
        <Stat label="Paid" invoices={invoices} today={today} currency={business.defaultCurrency} kind="paid" />
        <article className="border border-line bg-sheet p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Drafts</p>
          <p className="mt-3 font-serif text-4xl tabular-nums">{invoices.filter((invoice) => invoice.status === "draft").length}</p>
        </article>
      </div>

      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-2xl tracking-tight">Recent invoices</h2>
          <Link href="/app/invoices" className="text-sm font-semibold text-pine">
            All invoices
          </Link>
        </div>
        <InvoiceTable invoices={sortInvoices(invoices).slice(0, 5)} clients={state.clients} today={today} />
      </section>

      {planAllows(state.plan, "analytics") ? (
        <section className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(16rem,0.7fr)]">
          <article className="border border-line bg-sheet p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-2xl tracking-tight">Billed</h2>
              <div className="flex gap-1">
                {(["USD", "EUR"] as Currency[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`rounded-md px-2 py-1 text-xs font-semibold ${selected === code ? "bg-ink text-paper" : "text-muted"}`}
                    onClick={() => setCurrency(code)}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
            <BillingChart invoices={invoices} today={today} currency={selected} />
          </article>
          <article className="border border-line bg-sheet p-5">
            <h2 className="font-serif text-2xl tracking-tight">By client</h2>
            <ClientBreakdown invoices={invoices} clients={state.clients} currency={selected} />
          </article>
        </section>
      ) : (
        <section className="mt-10 border border-line bg-sheet p-6">
          <h2 className="font-serif text-2xl tracking-tight">Billing analytics</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
            Monthly totals and client breakdowns are part of Professional. Outstanding, overdue, and paid stay available
            on Starter.
          </p>
          <Link href="/app/plans" className="mt-4 inline-block text-sm font-semibold text-pine">
            See plans
          </Link>
        </section>
      )}
    </div>
  )
}

function Stat({
  label,
  invoices,
  today,
  currency,
  kind,
}: {
  label: string
  invoices: Invoice[]
  today: string
  currency: Currency
  kind: "open" | "overdue" | "paid"
}) {
  const amounts = { USD: 0, EUR: 0 }
  for (const invoice of invoices) {
    const status = displayStatus(invoice, today)
    const include =
      kind === "paid" ? status === "paid" : kind === "overdue" ? status === "overdue" : status === "sent" || status === "overdue"
    if (!include) continue
    amounts[invoice.currency] += summarize(invoice.items, invoice.taxRate, invoice.discountRate, invoice.discountAmount, invoice.shippingAmount).total
  }
  const ordered: Currency[] = [currency, currency === "USD" ? "EUR" : "USD"]
  const visible = ordered.filter((code) => amounts[code] > 0)
  const lines = visible.length > 0 ? visible : [currency]

  return (
    <article className="border border-line bg-sheet p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-3 font-serif text-3xl tabular-nums tracking-tight">{formatMoney(amounts[lines[0]], lines[0])}</p>
      {lines.slice(1).map((code) => (
        <p key={code} className="mt-1 text-sm tabular-nums text-muted">
          {formatMoney(amounts[code], code)}
        </p>
      ))}
    </article>
  )
}

function BillingChart({ invoices, today, currency }: { invoices: Invoice[]; today: string; currency: Currency }) {
  const months = lastMonths(today, 6).map((month) => {
    const amount = invoices
      .filter((invoice) => invoice.currency === currency && invoice.status !== "draft" && invoice.issueDate.startsWith(month.key))
      .reduce((sum, invoice) => sum + summarize(invoice.items, invoice.taxRate, invoice.discountRate, invoice.discountAmount, invoice.shippingAmount).total, 0)
    return { ...month, amount }
  })
  const max = Math.max(...months.map((month) => month.amount), 1)

  return (
    <div className="mt-6 flex h-52 items-end gap-3">
      {months.map((month) => (
        <div key={month.key} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2">
          <div className="truncate text-center text-[11px] tabular-nums text-muted">
            {month.amount ? formatCompact(month.amount, currency) : ""}
          </div>
          <div className="flex flex-1 items-end">
            <div
              className="w-full rounded-t-sm bg-pine"
              style={{ height: month.amount ? `${Math.max(8, (month.amount / max) * 100)}%` : "2px", opacity: month.amount ? 1 : 0.35 }}
              title={formatMoney(month.amount, currency)}
            />
          </div>
          <div className="text-center text-xs text-muted">{month.label}</div>
        </div>
      ))}
    </div>
  )
}

function ClientBreakdown({
  invoices,
  clients,
  currency,
}: {
  invoices: Invoice[]
  clients: { id: string; name: string }[]
  currency: Currency
}) {
  const totals = new Map<string, number>()
  for (const invoice of invoices) {
    if (invoice.currency !== currency || invoice.status === "draft") continue
    totals.set(
      invoice.clientId,
      (totals.get(invoice.clientId) ?? 0) + summarize(invoice.items, invoice.taxRate, invoice.discountRate, invoice.discountAmount, invoice.shippingAmount).total,
    )
  }
  const rows = [...totals.entries()]
    .map(([id, amount]) => ({ name: clients.find((client) => client.id === id)?.name ?? "Client", amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4)
  const max = Math.max(...rows.map((row) => row.amount), 1)

  if (rows.length === 0) return <p className="mt-4 text-sm text-muted">No billed invoices in {currency} yet.</p>

  return (
    <ul className="mt-5 space-y-4">
      {rows.map((row) => (
        <li key={row.name}>
          <div className="flex justify-between gap-3 text-sm">
            <span>{row.name}</span>
            <span className="tabular-nums">{formatCompact(row.amount, currency)}</span>
          </div>
          <div className="mt-1 h-1.5 bg-paper-deep">
            <div className="h-full bg-pine" style={{ width: `${(row.amount / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
