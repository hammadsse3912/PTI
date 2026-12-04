"use client"

import { useState } from "react"
import { usePageTitle } from "@/components/page-title"
import { formatMoney, todayISO } from "@/lib/format"
import { deleteClient, saveClient, useWorkspaceState } from "@/lib/store"
import { summarize } from "@/lib/totals"
import type { Client, Currency } from "@/lib/types"
import { displayStatus, invoicesForActive } from "@/lib/workspace"

const empty = { name: "", email: "", address: "", currency: "USD" as Currency }

export default function ClientsPage() {
  usePageTitle("Clients")
  const { state } = useWorkspaceState()
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState(empty)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  if (!state) return null

  const today = todayISO()
  const invoices = invoicesForActive(state)

  function edit(client: Client) {
    setEditing(client.id)
    setForm({ name: client.name, email: client.email, address: client.address, currency: client.currency })
    setError("")
    setNotice("")
  }

  function reset() {
    setEditing(null)
    setForm(empty)
    setError("")
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Clients</h1>
        <p className="mt-2 text-muted">People and companies you bill from this account.</p>
        <ul className="mt-6 divide-y divide-line border border-line bg-sheet">
          {state.clients.length === 0 ? (
            <li className="px-4 py-8 text-sm text-muted">No clients yet. Add one, or save an invoice with a new name.</li>
          ) : (
            state.clients.map((client) => {
              const open = { USD: 0, EUR: 0 }
              for (const invoice of invoices) {
                if (invoice.clientId !== client.id) continue
                const status = displayStatus(invoice, today)
                if (status !== "sent" && status !== "overdue") continue
                open[invoice.currency] += summarize(invoice.items, invoice.taxRate, invoice.discountRate, invoice.discountAmount, invoice.shippingAmount).total
              }
              const balances = (["USD", "EUR"] as Currency[]).filter((code) => open[code] > 0)
              return (
                <li key={client.id}>
                  <button type="button" className="w-full px-4 py-4 text-left hover:bg-paper" onClick={() => edit(client)}>
                    <span className="flex items-start justify-between gap-4">
                      <span>
                        <span className="block font-medium">{client.name}</span>
                        <span className="mt-1 block text-sm text-muted">{client.email || "No email"}</span>
                      </span>
                      <span className="text-right text-sm tabular-nums">
                        {balances.length === 0
                          ? "No open balance"
                          : balances.map((code) => (
                              <span key={code} className="block">
                                {formatMoney(open[code], code)}
                              </span>
                            ))}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </div>
      <form
        className="h-fit space-y-4 border border-line bg-sheet p-5"
        onSubmit={(event) => {
          event.preventDefault()
          void (async () => {
            const result = await saveClient({ id: editing ?? undefined, ...form })
            if (!result.ok) {
              setError(result.error)
              setNotice("")
              return
            }
            setError("")
            setNotice("Saved.")
            if (!editing) reset()
          })()
        }}
      >
        <h2 className="font-serif text-2xl tracking-tight">{editing ? "Edit client" : "New client"}</h2>
        <label className="field">
          Name
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </label>
        <label className="field">
          Address
          <textarea value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
        </label>
        <label className="field">
          Currency
          <select
            value={form.currency}
            onChange={(event) => setForm({ ...form, currency: event.target.value as Currency })}
          >
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </label>
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        {notice ? <p className="text-sm text-pine">{notice}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" type="submit">
            Save client
          </button>
          {editing ? (
            <button className="btn btn-ghost" type="button" onClick={reset}>
              Cancel
            </button>
          ) : null}
          {editing ? (
            <button
              className="btn btn-danger"
              type="button"
              onClick={() => {
                if (!window.confirm(`Delete ${form.name}?`)) return
                void (async () => {
                  const result = await deleteClient(editing)
                  if (!result.ok) {
                    setError(result.error)
                    return
                  }
                  reset()
                })()
              }}
            >
              Delete
            </button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
