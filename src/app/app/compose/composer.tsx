"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { InvoiceEditor } from "@/components/invoice-editor"
import { usePageTitle } from "@/components/page-title"
import { blankDraft, interpretPrompt } from "@/lib/draft"
import { interpretWithService } from "@/lib/invoice-api"
import { todayISO } from "@/lib/format"
import { planAllows, planName } from "@/lib/plans"
import { saveInvoice, useWorkspaceState } from "@/lib/store"
import type { Draft, InvoiceStatus } from "@/lib/types"
import { activeBusiness, allowance, nextInvoiceNumber } from "@/lib/workspace"

const examples = [
  "10 hours of consulting for Acme Corp at $120/hour, due in 30 days",
  "Logo redesign for Lumen Atelier, €2,400, plus 20% VAT, net 15",
  "3 days on-site workshop at $900/day and 5 hours of follow-up at $150/hour for Brightpath Labs, due December 20",
  "Website copywriting, 8 pages at $350 each for Juniper & Co, due in 14 days",
]

export function Composer({ initialPrompt }: { initialPrompt: string }) {
  usePageTitle("New invoice")
  const router = useRouter()
  const { state } = useWorkspaceState()
  const [prompt, setPrompt] = useState(initialPrompt)
  const [manual, setManual] = useState<{ warnings: string[]; draft: Draft } | null>(null)
  const [revision, setRevision] = useState(0)
  const [drafting, setDrafting] = useState(false)

  if (!state) return null
  const workspace = state

  const business = activeBusiness(workspace)
  const canGenerate = planAllows(workspace.plan, "generation")
  const derived =
    manual || !initialPrompt.trim() || !canGenerate ? null : interpretPrompt(initialPrompt, workspace)
  const session = manual ?? (derived ? { warnings: derived.result.warnings, draft: derived.draft } : null)
  const room = allowance(workspace)
  const blockedReason = room.ok
    ? undefined
    : `${planName(workspace.plan)} includes ${room.limit} invoices a month, and this month is full.`

  async function apply(text: string) {
    setPrompt(text)
    if (!canGenerate || drafting) return
    setDrafting(true)
    const local = interpretPrompt(text, workspace)
    try {
      const remote = await interpretWithService(text, workspace, todayISO())
      setManual(remote)
    } catch {
      setManual({
        warnings: [...local.result.warnings, "Qwen is unavailable, so this draft used the on-device rules."],
        draft: local.draft,
      })
    } finally {
      setDrafting(false)
      setRevision((value) => value + 1)
    }
  }

  function startBlank() {
    setManual({ warnings: [], draft: blankDraft(business) })
    setRevision((value) => value + 1)
  }

  async function onSave(draft: Draft, status: InvoiceStatus) {
    const result = await saveInvoice(draft, status)
    if (result.ok) router.push(`/app/invoices/${result.id}`)
    return result.ok ? { ok: true as const } : result
  }

  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="font-serif text-4xl tracking-tight">New invoice</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Describe the work the way you’d say it. Qwen reads it on this Mac, then you can edit the draft before saving.
      </p>

      <form
        className="no-print mt-6 max-w-3xl space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          apply(prompt)
        }}
      >
        <label className="field">
          Sentence
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={examples[0]}
            disabled={!canGenerate}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" type="submit" disabled={!canGenerate || !prompt.trim() || drafting}>
            {drafting ? "Drafting…" : "Draft from sentence"}
          </button>
          <button className="btn btn-ghost" type="button" onClick={startBlank}>
            Start blank
          </button>
        </div>
      </form>

      {!canGenerate ? (
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">
          {planName(workspace.plan)} doesn’t include sentence drafting. You can still write the invoice by hand, or{" "}
          <Link href="/app/plans" className="font-semibold text-pine">
            switch to Professional
          </Link>
          .
        </p>
      ) : (
        <div className="no-print mt-4 flex flex-wrap gap-2">
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              className="rounded-full border border-line px-3 py-1.5 text-left text-xs text-muted hover:text-ink"
              onClick={() => apply(example)}
            >
              {example}
            </button>
          ))}
        </div>
      )}

      <div className="mt-8">
        {session ? (
          <InvoiceEditor
            key={manual ? revision : "initial"}
            initial={session.draft}
            warnings={session.warnings}
            clients={workspace.clients}
            business={business}
            accent={planAllows(workspace.plan, "brand") ? business.accent : "#1c6b4a"}
            status="draft"
            number={nextInvoiceNumber(workspace.invoices)}
            blockedReason={blockedReason}
            onSave={onSave}
          />
        ) : (
          <p className="border border-dashed border-line px-4 py-10 text-sm text-muted">
            The invoice will appear here after you draft it.
          </p>
        )}
      </div>
    </div>
  )
}
