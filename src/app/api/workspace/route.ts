import { NextResponse } from "next/server"
import type { Business, Currency, Draft, InvoiceStatus, PlanId } from "@/lib/types"
import { currentUser } from "@/server/auth"
import {
  createBusiness,
  deleteClient,
  deleteInvoice,
  dismissWelcome,
  loadWorkspace,
  resetSample,
  saveBusiness,
  saveClient,
  saveInvoice,
  setActiveBusiness,
  setOwnerName,
  setPlan,
  startFresh,
  type MutationResult,
} from "@/server/workspace-service"

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 })
  const workspace = await loadWorkspace(user.id)
  return NextResponse.json({ ok: true, email: user.email, workspace })
}

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 })

  const body = await readBody(request)
  if (!body || typeof body.action !== "string") {
    return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 })
  }

  try {
    const result = await run(user.id, body)
    if (!result) return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 })
    return NextResponse.json({ ...result, email: user.email }, { status: result.ok ? 200 : 400 })
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save that change." }, { status: 500 })
  }
}

async function run(userId: string, body: Record<string, unknown>): Promise<MutationResult | null> {
  switch (body.action) {
    case "saveInvoice": {
      const draft = asDraft(body.draft)
      if (!draft || !isStatus(body.status)) return { ok: false, error: "That invoice could not be read." }
      return saveInvoice(userId, draft, body.status)
    }
    case "deleteInvoice":
      return typeof body.id === "string" ? deleteInvoice(userId, body.id) : { ok: false, error: "Missing invoice." }
    case "saveClient":
      return saveClient(userId, {
        id: typeof body.id === "string" ? body.id : undefined,
        name: typeof body.name === "string" ? body.name : "",
        email: typeof body.email === "string" ? body.email : "",
        address: typeof body.address === "string" ? body.address : "",
        currency: isCurrency(body.currency) ? body.currency : "USD",
      })
    case "deleteClient":
      return typeof body.id === "string" ? deleteClient(userId, body.id) : { ok: false, error: "Missing client." }
    case "saveBusiness":
      return isBusiness(body.business) ? saveBusiness(userId, body.business) : { ok: false, error: "That profile could not be read." }
    case "createBusiness":
      return createBusiness(userId)
    case "setActiveBusiness":
      return typeof body.id === "string" ? setActiveBusiness(userId, body.id) : { ok: false, error: "Missing business." }
    case "setPlan":
      return isPlan(body.plan) ? setPlan(userId, body.plan) : { ok: false, error: "Choose a plan." }
    case "setOwnerName":
      return typeof body.ownerName === "string" ? setOwnerName(userId, body.ownerName) : { ok: false, error: "Add your name." }
    case "dismissWelcome":
      return dismissWelcome(userId)
    case "resetSample":
      return resetSample(userId)
    case "startFresh":
      return startFresh(userId)
    default:
      return null
  }
}

async function readBody(request: Request) {
  try {
    const body = await request.json()
    if (!body || typeof body !== "object") return null
    return body as Record<string, unknown>
  } catch {
    return null
  }
}

function isCurrency(value: unknown): value is Currency {
  return value === "USD" || value === "EUR"
}

function isStatus(value: unknown): value is InvoiceStatus {
  return value === "draft" || value === "sent" || value === "paid"
}

function isPlan(value: unknown): value is PlanId {
  return value === "starter" || value === "professional" || value === "business"
}

function asDraft(value: unknown): Draft | null {
  if (!value || typeof value !== "object") return null
  const draft = value as Draft
  if (typeof draft.businessId !== "string" || typeof draft.clientName !== "string" || !Array.isArray(draft.items)) {
    return null
  }
  return draft
}

function isBusiness(value: unknown): value is Business {
  if (!value || typeof value !== "object") return false
  const business = value as Business
  return typeof business.id === "string" && typeof business.name === "string"
}
