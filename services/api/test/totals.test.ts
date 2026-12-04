import assert from "node:assert/strict"
import test from "node:test"
import { summarize } from "../src/invoice/totals"

test("applies a percent discount before tax and then adds shipping", () => {
  const totals = summarize(
    [
      { quantity: 5, rate: 200 },
      { quantity: 3, rate: 150 },
      { quantity: 2, rate: 300 },
    ],
    8,
    15,
    0,
    50,
  )
  assert.equal(totals.subtotal, 2050)
  assert.equal(totals.discount, 307.5)
  assert.equal(totals.taxable, 1742.5)
  assert.equal(totals.tax, 139.4)
  assert.equal(totals.shipping, 50)
  assert.equal(totals.total, 1931.9)
})

test("taxes each line at its own rate", () => {
  const totals = summarize(
    [
      { quantity: 1, rate: 500, taxRate: 10 },
      { quantity: 1, rate: 300, taxRate: 5 },
      { quantity: 1, rate: 700, taxRate: 15 },
    ],
    0,
  )
  assert.equal(totals.tax, 170)
  assert.equal(totals.total, 1670)
})
