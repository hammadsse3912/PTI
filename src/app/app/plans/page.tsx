"use client"

import { usePageTitle } from "@/components/page-title"
import { planName, PLAN_CATALOG, PLAN_LIMITS } from "@/lib/plans"
import { resetSample, setPlan, startFresh, useWorkspaceState } from "@/lib/store"
import type { PlanId } from "@/lib/types"

export default function PlansPage() {
  usePageTitle("Plan")
  const { state } = useWorkspaceState()
  if (!state) return null

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-serif text-4xl tracking-tight">Plan</h1>
      <p className="mt-2 max-w-2xl text-muted">
        You’re on {planName(state.plan)}. Switching updates the plan on your account and doesn’t charge a card. Team
        seats, priority support, and API access are part of the published offer and are not in this app yet.
      </p>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {PLAN_CATALOG.map((plan) => {
          const current = plan.id === state.plan
          return (
            <article key={plan.id} className={`border p-5 ${current ? "border-ink bg-sheet" : "border-line bg-sheet"}`}>
              <p className="text-sm text-muted">{plan.who}</p>
              <h2 className="mt-2 font-serif text-3xl">{plan.name}</h2>
              <p className="mt-3 font-serif text-4xl">
                {plan.price}
                <span className="font-sans text-base text-muted">{plan.cadence}</span>
              </p>
              <ul className="mt-4 space-y-2 text-sm leading-6">
                {plan.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <button
                type="button"
                className="btn btn-primary mt-6"
                disabled={current}
                onClick={() => void setPlan(plan.id as PlanId)}
              >
                {current ? "Current plan" : `Use ${plan.name}`}
              </button>
            </article>
          )
        })}
      </div>
      <article className="mt-4 border border-line p-5">
        <h2 className="font-serif text-3xl">Enterprise</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Custom pricing for API access, integrations, an SLA, and dedicated onboarding. Not available as a self-serve
          plan in this preview.
        </p>
      </article>
      <section className="mt-10 border-t border-line pt-8">
        <h2 className="font-serif text-2xl">Workspace data</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Invoices, clients, and profiles are stored on your account. {planName(state.plan)} allows{" "}
          {formatLimit(PLAN_LIMITS[state.plan].invoicesPerMonth)} invoices a month and {PLAN_LIMITS[state.plan].businesses}{" "}
          {PLAN_LIMITS[state.plan].businesses === 1 ? "business profile" : "business profiles"}.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (window.confirm("Replace this workspace with the Northline Studio sample?")) void resetSample()
            }}
          >
            Restore sample
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              if (window.confirm("Clear clients and invoices and start from an empty profile?")) void startFresh()
            }}
          >
            Start empty
          </button>
        </div>
      </section>
    </div>
  )
}

function formatLimit(limit: number) {
  return Number.isFinite(limit) ? String(limit) : "unlimited"
}
