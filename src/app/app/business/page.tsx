"use client"

import { useState } from "react"
import Link from "next/link"
import { usePageTitle } from "@/components/page-title"
import { ACCENTS, planAllows, planName, PLAN_LIMITS } from "@/lib/plans"
import { createBusiness, saveBusiness, setActiveBusiness, setOwnerName, useWorkspaceState } from "@/lib/store"
import type { Currency, Workspace } from "@/lib/types"
import { activeBusiness } from "@/lib/workspace"

export default function BusinessPage() {
  usePageTitle("Business")
  const { state } = useWorkspaceState()
  if (!state) return null
  return <BusinessEditor state={state} />
}

function BusinessEditor({ state }: { state: Workspace }) {
  const business = activeBusiness(state)
  const [form, setForm] = useState(business)
  const [owner, setOwner] = useState(state.ownerName)
  const [seenId, setSeenId] = useState(business.id)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  if (business.id !== seenId) {
    setSeenId(business.id)
    setForm(business)
    setOwner(state.ownerName)
  }

  const branded = planAllows(state.plan, "brand")

  return (
    <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          void (async () => {
            const saved = await saveBusiness({ ...form, name: form.name.trim() || business.name })
            if (!saved.ok) {
              setError(saved.error)
              setNotice("")
              return
            }
            const named = await setOwnerName(owner)
            if (!named.ok) {
              setError(named.error)
              setNotice("")
              return
            }
            setNotice("Saved.")
            setError("")
          })()
        }}
      >
        <h1 className="font-serif text-4xl tracking-tight">Business</h1>
        <p className="text-muted">This profile is the letterhead on invoices from {form.name || "this business"}.</p>
        <label className="field">
          Your name
          <input value={owner} onChange={(event) => setOwner(event.target.value)} />
        </label>
        <label className="field">
          Business name
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field">
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>
          <label className="field">
            Phone
            <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </label>
        </div>
        <label className="field">
          Address
          <textarea value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field">
            Tax ID
            <input value={form.taxId} onChange={(event) => setForm({ ...form, taxId: event.target.value })} />
          </label>
          <label className="field">
            Default currency
            <select
              value={form.defaultCurrency}
              onChange={(event) => setForm({ ...form, defaultCurrency: event.target.value as Currency })}
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </label>
        </div>
        <label className="field">
          Default tax rate
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={form.defaultTaxRate}
            onChange={(event) => setForm({ ...form, defaultTaxRate: Number(event.target.value) })}
          />
        </label>
        <label className="field">
          Payment instructions
          <textarea
            value={form.paymentInstructions}
            onChange={(event) => setForm({ ...form, paymentInstructions: event.target.value })}
          />
        </label>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Invoice color</p>
          {branded ? (
            <div className="mt-2 flex gap-2">
              {ACCENTS.map((accent) => (
                <button
                  key={accent.id}
                  type="button"
                  aria-label={accent.name}
                  className={`h-8 w-8 rounded-full ${form.accent === accent.value ? "ring-2 ring-ink ring-offset-2" : ""}`}
                  style={{ background: accent.value }}
                  onClick={() => setForm({ ...form, accent: accent.value })}
                />
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Branded color is part of Professional. Invoices use pine on {planName(state.plan)}.{" "}
              <Link href="/app/plans" className="font-semibold text-pine">
                See plans
              </Link>
            </p>
          )}
        </div>
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        {notice ? <p className="text-sm text-pine">{notice}</p> : null}
        <button className="btn btn-primary" type="submit">
          Save profile
        </button>
      </form>
      <aside className="space-y-3">
        <h2 className="font-serif text-2xl tracking-tight">Profiles</h2>
        <ul className="space-y-2">
          {state.businesses.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`w-full border px-3 py-3 text-left ${item.id === state.activeBusinessId ? "border-ink bg-sheet" : "border-line"}`}
                onClick={() => void setActiveBusiness(item.id)}
              >
                <span className="block font-medium">{item.name}</span>
                <span className="text-sm text-muted">{item.defaultCurrency}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            void (async () => {
              const result = await createBusiness()
              if (!result.ok) {
                setError(result.error)
                setNotice("")
              }
            })()
          }}
        >
          Add profile
        </button>
        <p className="text-xs leading-5 text-muted">
          {planName(state.plan)} includes {PLAN_LIMITS[state.plan].businesses}{" "}
          {PLAN_LIMITS[state.plan].businesses === 1 ? "profile" : "profiles"}.
        </p>
      </aside>
    </div>
  )
}
