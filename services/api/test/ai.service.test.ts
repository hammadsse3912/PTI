import assert from "node:assert/strict"
import test from "node:test"
import { HttpService } from "@nestjs/axios"
import { BadGatewayException, GatewayTimeoutException } from "@nestjs/common"
import { AxiosError } from "axios"
import { of, throwError } from "rxjs"
import { AiService } from "../src/ai/ai.service"

const input = { prompt: "10 hours for Acme at $120", today: "2026-12-04", defaultCurrency: "USD" as const, defaultTaxRate: 0, knownClients: ["Acme Corp"] }

test("returns a preview and does not mark the invoice saved", async () => {
  const ai = new AiService({
    post: () =>
      of({
        data: {
          clientName: "Acme Corp",
          currency: "USD",
          taxRate: 0,
          items: [{ description: "Consulting", quantity: 10, rate: 120, taxRate: 0 }],
        },
      }),
  } as unknown as HttpService)
  const draft = await ai.generate(input)
  assert.equal(draft.ok, true)
  assert.equal(draft.saved, false)
  assert.equal(draft.totals.total, 1200)
})

test("turns a model timeout into a gateway timeout", async () => {
  const timeout = new AxiosError("timeout")
  timeout.code = "ECONNABORTED"
  const ai = new AiService({ post: () => throwError(() => timeout) } as unknown as HttpService)
  await assert.rejects(() => ai.generate(input), (error: unknown) => error instanceof GatewayTimeoutException)
})

test("rejects invalid JSON from the model", async () => {
  const ai = new AiService({ post: () => of({ data: "no object here" }) } as unknown as HttpService)
  await assert.rejects(() => ai.generate(input), (error: unknown) => error instanceof BadGatewayException)
})
