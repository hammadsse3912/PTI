import { toDraft } from "@/lib/draft"
import type { ParseResult } from "@/lib/parse-prompt"
import type { Workspace } from "@/lib/types"
import { activeBusiness } from "@/lib/workspace"

const apiUrl = process.env.NEXT_PUBLIC_INVOICE_API ?? "http://127.0.0.1:4000"

export async function interpretWithService(prompt: string, state: Workspace, today: string) {
  const business = activeBusiness(state)
  const response = await fetch(`${apiUrl}/ai/generate-invoice`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      prompt,
      today,
      defaultCurrency: business.defaultCurrency,
      defaultTaxRate: business.defaultTaxRate,
      knownClients: state.clients.map((client) => client.name),
    }),
  })
  if (!response.ok) {
    throw new Error("The invoice service could not read that sentence.")
  }
  const body = (await response.json()) as { ok: true; result: ParseResult; clarifications?: string[] }
  return {
    warnings: [...(body.clarifications ?? []), ...body.result.warnings],
    draft: toDraft(body.result, business, state.clients, prompt),
  }
}
