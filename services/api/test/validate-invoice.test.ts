import assert from "node:assert/strict"
import test from "node:test"
import { validateInvoice } from "../src/ai/validate-invoice"

const input = { prompt: "bill someone", today: "2026-12-04", defaultCurrency: "USD" as const, defaultTaxRate: 0, knownClients: ["Acme Corp"] }

test("keeps a complete draft and calculates the total", () => {
  const checked = validateInvoice(
    {
      clientName: "Acme Corp",
      currency: "USD",
      taxRate: 0,
      items: [{ description: "Consulting", quantity: 10, rate: 120, taxRate: 0 }],
      dueDate: "2027-01-03",
      issueDate: "2026-12-04",
    },
    input,
  )
  assert.equal(checked.needsClarification, false)
  assert.equal(checked.result.clientName, "Acme Corp")
  assert.equal(checked.totals.total, 1200)
})

test("asks for the missing client and lines instead of inventing them", () => {
  const checked = validateInvoice({ clientName: "", currency: "USD", items: [] }, input)
  assert.equal(checked.needsClarification, true)
  assert.deepEqual(checked.clarifications, [
    "Who should this invoice be billed to?",
    "Which services or products should be billed, and at what price?",
  ])
  assert.equal(checked.result.clientName, "")
  assert.equal(checked.result.items.length, 0)
  assert.equal(checked.totals.total, 0)
})

test("rejects a response that is not an invoice object", () => {
  assert.throws(() => validateInvoice("not json", input), /unusable invoice/)
  assert.throws(() => validateInvoice({ clientName: "Acme" }, input), /unusable invoice/)
})
