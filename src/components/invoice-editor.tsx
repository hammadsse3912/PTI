"use client"

import { useState } from "react"
import { InvoiceDocument } from "@/components/invoice-document"
import { formatMoney } from "@/lib/format"
import { lineAmount, summarize } from "@/lib/totals"
import type { Business, Client, Currency, DisplayStatus, Draft, InvoiceStatus } from "@/lib/types"
import { uid } from "@/lib/uid"

export function InvoiceEditor({
  initial,
  warnings,
  clients,
  business,
  accent,
  status,
  number,
  blockedReason,
  onSave,
}: {
  initial: Draft
  warnings: string[]
  clients: Client[]
  business: Business
  accent: string
  status: DisplayStatus
  number: string
  blockedReason?: string
  onSave: (draft: Draft, status: InvoiceStatus) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const stored: InvoiceStatus = status === "overdue" ? "sent" : status
  const matched = clients.find((client) => client.name.toLowerCase() === draft.clientName.trim().toLowerCase())

  function updateItem(id: string, patch: Partial<Draft["items"][number]>) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }))
  }

  async function save(next: InvoiceStatus) {
    setSaving(true)
    const result = await onSave(draft, next)
    setSaving(false)
    setError(result.ok ? "" : result.error)
  }

  function setClientName(name: string) {
    const match = clients.find((client) => client.name.toLowerCase() === name.trim().toLowerCase())
    setDraft((current) => ({
      ...current,
      clientName: name,
      clientId: match?.id ?? null,
      currency: current.currencyLocked ? current.currency : (match?.currency ?? current.currency),
    }))
  }

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.92fr)]">
      <form
        className="no-print space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          save(stored)
        }}
      >
        {draft.prompt ? (
          <p className="border-l-2 border-pine pl-3 text-sm leading-6 text-muted">“{draft.prompt}”</p>
        ) : null}
        {warnings.length > 0 ? (
          <div className="border border-line bg-paper-deep/50 px-4 py-3 text-sm leading-6">
            <p className="font-semibold text-ink">Check these</p>
            <ul className="mt-1 list-disc pl-5 text-muted">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field sm:col-span-2">
            Client
            <input
              list="client-names"
              value={draft.clientName}
              onChange={(event) => setClientName(event.target.value)}
              placeholder="Acme Corp"
              required
            />
            <datalist id="client-names">
              {clients.map((client) => (
                <option key={client.id} value={client.name} />
              ))}
            </datalist>
          </label>
          <label className="field">
            Currency
            <select
              value={draft.currency}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  currency: event.target.value as Currency,
                  currencyLocked: true,
                }))
              }
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </label>
          <label className="field">
            Shipping
            <input
              type="number"
              min="0"
              step="0.01"
              value={draft.shippingAmount}
              onChange={(event) => setDraft((current) => ({ ...current, shippingAmount: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            Discount amount
            <input
              type="number"
              min="0"
              step="0.01"
              value={draft.discountAmount}
              onChange={(event) => setDraft((current) => ({ ...current, discountAmount: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            Discount %
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={draft.discountRate}
              onChange={(event) => setDraft((current) => ({ ...current, discountRate: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            Tax rate
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={draft.taxRate}
              onChange={(event) => setDraft((current) => ({ ...current, taxRate: Number(event.target.value) }))}
            />
          </label>
          <label className="field">
            Issued
            <input
              type="date"
              value={draft.issueDate}
              onChange={(event) => setDraft((current) => ({ ...current, issueDate: event.target.value }))}
              required
            />
          </label>
          <label className="field">
            Due
            <input
              type="date"
              value={draft.dueDate}
              onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))}
              required
            />
          </label>
        </div>

        <div className="space-y-3">
          <div className="hidden gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted md:grid md:grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_6.5rem_2rem]">
            <span>Description</span>
            <span>Qty</span>
            <span>Rate</span>
            <span className="text-right">Amount</span>
            <span />
          </div>
          {draft.items.map((item) => (
            <div
              key={item.id}
              className="grid gap-2 md:grid-cols-[minmax(0,1fr)_5.5rem_7.5rem_6.5rem_2rem] md:items-center"
            >
              <input
                className="rounded-[0.5rem] border border-line bg-white px-3 py-2"
                value={item.description}
                placeholder="Description"
                aria-label="Description"
                onChange={(event) => updateItem(item.id, { description: event.target.value })}
              />
              <input
                className="rounded-[0.5rem] border border-line bg-white px-3 py-2 tabular-nums"
                type="number"
                min="0"
                step="0.25"
                value={item.quantity}
                aria-label="Quantity"
                onChange={(event) => updateItem(item.id, { quantity: Number(event.target.value) })}
              />
              <input
                className="rounded-[0.5rem] border border-line bg-white px-3 py-2 tabular-nums"
                type="number"
                step="0.01"
                value={item.rate}
                aria-label="Rate"
                onChange={(event) => updateItem(item.id, { rate: Number(event.target.value) })}
              />
              <p className="text-right text-sm tabular-nums">{formatMoney(lineAmount(item), draft.currency)}</p>
              <button
                type="button"
                className="text-muted hover:text-clay"
                aria-label="Remove line"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    items:
                      current.items.length === 1
                        ? current.items
                        : current.items.filter((line) => line.id !== item.id),
                  }))
                }
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() =>
              setDraft((current) => ({
                ...current,
                items: [...current.items, { id: uid("li"), description: "", quantity: 1, rate: 0, taxRate: 0 }],
              }))
            }
          >
            Add line
          </button>
        </div>

        <label className="field">
          Note to client
          <textarea
            value={draft.notes}
            onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
            placeholder="Optional note printed on the invoice"
          />
        </label>

        {blockedReason ? <p className="text-sm text-clay">{blockedReason}</p> : null}
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        {!matched && draft.clientName.trim() ? (
          <p className="text-sm text-muted">New client — they’ll be saved with this invoice.</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" type="submit" disabled={Boolean(blockedReason) || saving}>
            {saving ? "Saving…" : stored === "draft" ? "Save draft" : "Save"}
          </button>
          {stored === "draft" ? (
            <button className="btn btn-ghost" type="button" disabled={Boolean(blockedReason) || saving} onClick={() => void save("sent")}>
              Mark sent
            </button>
          ) : null}
          {stored === "sent" ? (
            <button className="btn btn-ghost" type="button" disabled={Boolean(blockedReason) || saving} onClick={() => void save("paid")}>
              Mark paid
            </button>
          ) : null}
          {stored !== "draft" ? (
            <button className="btn btn-ghost" type="button" disabled={Boolean(blockedReason) || saving} onClick={() => void save("draft")}>
              Move to draft
            </button>
          ) : null}
          <button className="btn btn-ghost" type="button" onClick={() => window.print()}>
            Print
          </button>
        </div>
        <p className="text-right text-sm text-muted">
          Total {formatMoney(summarize(draft.items, draft.taxRate, draft.discountRate, draft.discountAmount, draft.shippingAmount).total, draft.currency)}
        </p>
      </form>

      <div className="xl:sticky xl:top-8">
        <InvoiceDocument
          printable
          business={{ ...business, name: draft.issuerName || business.name }}
          clientName={draft.clientName}
          clientEmail={matched?.email}
          clientAddress={matched?.address}
          number={number}
          status={status}
          currency={draft.currency}
          issueDate={draft.issueDate || initial.issueDate}
          dueDate={draft.dueDate || initial.dueDate}
          taxRate={draft.taxRate}
          discountRate={draft.discountRate}
          discountAmount={draft.discountAmount}
          shippingAmount={draft.shippingAmount}
          exchangeRate={draft.exchangeRate}
          exchangeCurrency={draft.exchangeCurrency}
          items={draft.items}
          notes={draft.notes}
          accent={accent}
        />
      </div>
    </div>
  )
}
