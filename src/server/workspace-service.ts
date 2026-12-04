import { Prisma } from "@prisma/client"
import { monthKeyFromTimestamp } from "@/lib/format"
import { planAllows, planName, PLAN_LIMITS } from "@/lib/plans"
import { createSeed } from "@/lib/seed"
import type { Business, Currency, Draft, Invoice, InvoiceStatus, PlanId, Workspace } from "@/lib/types"
import { uid } from "@/lib/uid"
import { nextInvoiceNumber } from "@/lib/workspace"
import { prisma } from "@/server/db"

type Tx = Prisma.TransactionClient

export type MutationResult =
  | { ok: true; workspace: Workspace; id?: string }
  | { ok: false; error: string }

class ServiceError extends Error {}

function fail(error: string): MutationResult {
  return { ok: false, error }
}

function asPlan(value: string): PlanId {
  if (value === "starter" || value === "professional" || value === "business") return value
  return "professional"
}

function isCurrency(value: unknown): value is Currency {
  return value === "USD" || value === "EUR"
}

function isStatus(value: unknown): value is InvoiceStatus {
  return value === "draft" || value === "sent" || value === "paid"
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function blankBusiness(id: string, name: string): Business {
  return {
    id,
    name,
    email: "",
    phone: "",
    address: "",
    taxId: "",
    defaultCurrency: "USD",
    defaultTaxRate: 0,
    paymentInstructions: "Payment by bank transfer. Please reference the invoice number.",
    accent: "#1c6b4a",
  }
}

function personalizeSeed(seed: Workspace, ownerName: string): Workspace {
  const businessIds = new Map(seed.businesses.map((business) => [business.id, uid("biz")]))
  const clientIds = new Map(seed.clients.map((client) => [client.id, uid("cli")]))
  return {
    ...seed,
    ownerName,
    activeBusinessId: businessIds.get(seed.activeBusinessId) ?? uid("biz"),
    businesses: seed.businesses.map((business) => ({
      ...business,
      id: businessIds.get(business.id) ?? business.id,
    })),
    clients: seed.clients.map((client) => ({
      ...client,
      id: clientIds.get(client.id) ?? client.id,
    })),
    invoices: seed.invoices.map((invoice) => ({
      ...invoice,
      id: uid("inv"),
      businessId: businessIds.get(invoice.businessId) ?? invoice.businessId,
      clientId: clientIds.get(invoice.clientId) ?? invoice.clientId,
      items: invoice.items.map((item) => ({ ...item, id: uid("li") })),
    })),
  }
}

function toWorkspace(user: {
  name: string
  plan: string
  welcomeSeen: boolean
  activeBusinessId: string | null
  businesses: {
    id: string
    name: string
    email: string
    phone: string
    address: string
    taxId: string
    defaultCurrency: string
    defaultTaxRate: number
    paymentInstructions: string
    accent: string
  }[]
  clients: { id: string; name: string; email: string; address: string; currency: string }[]
  invoices: {
    id: string
    number: string
    businessId: string
    clientId: string
    status: string
    currency: string
    issueDate: string
    dueDate: string
    taxRate: number
    discountRate: number
    discountAmount: number
    shippingAmount: number
    exchangeRate: number
    exchangeCurrency: string
    issuerName: string
    notes: string
    prompt: string | null
    createdAt: Date
    updatedAt: Date
    items: { id: string; description: string; quantity: number; rate: number; taxRate: number; position: number }[]
  }[]
}): Workspace {
  if (user.businesses.length === 0) {
    throw new Error("Account has no business profile")
  }
  const activeBusinessId = user.businesses.some((business) => business.id === user.activeBusinessId)
    ? user.activeBusinessId!
    : user.businesses[0].id
  return {
    version: 1,
    ownerName: user.name,
    plan: asPlan(user.plan),
    welcomeSeen: user.welcomeSeen,
    activeBusinessId,
    businesses: user.businesses.map((business) => ({
      id: business.id,
      name: business.name,
      email: business.email,
      phone: business.phone,
      address: business.address,
      taxId: business.taxId,
      defaultCurrency: isCurrency(business.defaultCurrency) ? business.defaultCurrency : "USD",
      defaultTaxRate: business.defaultTaxRate,
      paymentInstructions: business.paymentInstructions,
      accent: business.accent,
    })),
    clients: user.clients.map((client) => ({
      id: client.id,
      name: client.name,
      email: client.email,
      address: client.address,
      currency: isCurrency(client.currency) ? client.currency : "USD",
    })),
    invoices: user.invoices.map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      businessId: invoice.businessId,
      clientId: invoice.clientId,
      status: isStatus(invoice.status) ? invoice.status : "draft",
      currency: isCurrency(invoice.currency) ? invoice.currency : "USD",
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      taxRate: invoice.taxRate,
      discountRate: invoice.discountRate,
      discountAmount: invoice.discountAmount,
      shippingAmount: invoice.shippingAmount,
      exchangeRate: invoice.exchangeRate,
      exchangeCurrency: invoice.exchangeCurrency === "USD" || invoice.exchangeCurrency === "EUR" ? invoice.exchangeCurrency : "",
      issuerName: invoice.issuerName,
      notes: invoice.notes,
      prompt: invoice.prompt ?? undefined,
      createdAt: invoice.createdAt.toISOString(),
      updatedAt: invoice.updatedAt.toISOString(),
      items: [...invoice.items]
        .sort((a, b) => a.position - b.position)
        .map((item) => ({
          id: item.id,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          taxRate: item.taxRate,
        })),
    })),
  }
}

const workspaceInclude = {
  businesses: { orderBy: { name: "asc" as const } },
  clients: { orderBy: { name: "asc" as const } },
  invoices: {
    orderBy: { createdAt: "desc" as const },
    include: { items: { orderBy: { position: "asc" as const } } },
  },
}

export async function loadWorkspace(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: workspaceInclude,
  })
  return toWorkspace(user)
}

async function done(userId: string, id?: string): Promise<MutationResult> {
  return { ok: true, workspace: await loadWorkspace(userId), id }
}

async function writeGraph(tx: Tx, userId: string, workspace: Workspace) {
  await tx.business.createMany({
    data: workspace.businesses.map((business) => ({
      id: business.id,
      userId,
      name: business.name,
      email: business.email,
      phone: business.phone,
      address: business.address,
      taxId: business.taxId,
      defaultCurrency: business.defaultCurrency,
      defaultTaxRate: business.defaultTaxRate,
      paymentInstructions: business.paymentInstructions,
      accent: business.accent,
    })),
  })
  if (workspace.clients.length > 0) {
    await tx.client.createMany({
      data: workspace.clients.map((client) => ({
        id: client.id,
        userId,
        name: client.name,
        email: client.email,
        address: client.address,
        currency: client.currency,
      })),
    })
  }
  for (const invoice of workspace.invoices) {
    await tx.invoice.create({
      data: {
        id: invoice.id,
        userId,
        businessId: invoice.businessId,
        clientId: invoice.clientId,
        number: invoice.number,
        status: invoice.status,
        currency: invoice.currency,
        issueDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        taxRate: invoice.taxRate,
        discountRate: invoice.discountRate,
        discountAmount: invoice.discountAmount,
        shippingAmount: invoice.shippingAmount,
        exchangeRate: invoice.exchangeRate,
        exchangeCurrency: invoice.exchangeCurrency,
        issuerName: invoice.issuerName,
        notes: invoice.notes,
        prompt: invoice.prompt ?? null,
        createdAt: new Date(invoice.createdAt),
        updatedAt: new Date(invoice.updatedAt),
        items: {
          create: invoice.items.map((item, position) => ({
            id: item.id,
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            taxRate: item.taxRate,
            position,
          })),
        },
      },
    })
  }
}

async function replaceWorkspace(userId: string, next: Workspace) {
  await prisma.$transaction(async (tx) => {
    await tx.invoice.deleteMany({ where: { userId } })
    await tx.client.deleteMany({ where: { userId } })
    await tx.business.deleteMany({ where: { userId } })
    await writeGraph(tx, userId, next)
    await tx.user.update({
      where: { id: userId },
      data: {
        name: next.ownerName,
        plan: next.plan,
        welcomeSeen: next.welcomeSeen,
        activeBusinessId: next.activeBusinessId,
      },
    })
    await tx.subscription.update({
      where: { userId },
      data: { plan: next.plan },
    })
  })
}

export async function createAccount(input: { email: string; name: string; passwordHash: string }) {
  const seed = personalizeSeed(createSeed(new Date()), input.name)
  const userId = uid("usr")
  await prisma.$transaction(async (tx) => {
    await tx.user.create({
      data: {
        id: userId,
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
        plan: seed.plan,
        welcomeSeen: false,
        activeBusinessId: seed.activeBusinessId,
      },
    })
    await tx.subscription.create({
      data: {
        id: uid("sub"),
        userId,
        plan: seed.plan,
        status: "active",
        provider: "none",
      },
    })
    await writeGraph(tx, userId, seed)
  })
  return userId
}

function cleanItems(items: Draft["items"]) {
  return items
    .map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      rate: Number(item.rate),
      taxRate: Number(item.taxRate) || 0,
    }))
    .filter(
      (item) =>
        item.description &&
        item.quantity >= 0 &&
        Number.isFinite(item.rate) &&
        Math.abs(item.rate) <= 10_000_000 &&
        item.rate !== 0 &&
        item.taxRate >= 0 &&
        item.taxRate <= 100,
    )
}

export async function saveInvoice(userId: string, draft: Draft, status: InvoiceStatus): Promise<MutationResult> {
  const clientName = draft.clientName.trim()
  if (!clientName) return fail("Add a client name.")
  if (!isCurrency(draft.currency)) return fail("Choose USD or EUR.")
  if (!isStatus(status)) return fail("Choose a status.")
  if (!isDate(draft.issueDate) || !isDate(draft.dueDate)) return fail("Choose issue and due dates.")
  const taxRate = Number(draft.taxRate) || 0
  const discountRate = Number(draft.discountRate) || 0
  const discountAmount = Number(draft.discountAmount) || 0
  const shippingAmount = Number(draft.shippingAmount) || 0
  const exchangeRate = Number(draft.exchangeRate) || 0
  const exchangeCurrency = draft.exchangeCurrency === "USD" || draft.exchangeCurrency === "EUR" ? draft.exchangeCurrency : ""
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return fail("Tax rate must be between 0 and 100.")
  if (!Number.isFinite(discountRate) || discountRate < 0 || discountRate > 100) {
    return fail("Discount must be between 0 and 100.")
  }
  if (!Number.isFinite(discountAmount) || discountAmount < 0 || discountAmount > 10_000_000) {
    return fail("Discount amount must be zero or more.")
  }
  if (!Number.isFinite(shippingAmount) || shippingAmount < 0 || shippingAmount > 10_000_000) {
    return fail("Shipping must be zero or more.")
  }
  if (!Number.isFinite(exchangeRate) || exchangeRate < 0 || exchangeRate > 1000) {
    return fail("Exchange rate must be zero or more.")
  }
  const items = cleanItems(draft.items ?? [])
  if (items.length === 0) return fail("Add a line item with a description and a quantity.")

  try {
    const id = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } })
      const business = await tx.business.findFirst({ where: { id: draft.businessId, userId } })
      if (!business) throw new ServiceError("Choose a business profile.")

      const existing = draft.id ? await tx.invoice.findFirst({ where: { id: draft.id, userId } }) : null
      if (draft.id && !existing) throw new ServiceError("That invoice is no longer on this account.")

      if (!existing) {
        const limit = PLAN_LIMITS[asPlan(user.plan)].invoicesPerMonth
        if (Number.isFinite(limit)) {
          const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
          const created = await tx.invoice.findMany({ where: { userId }, select: { createdAt: true } })
          const used = created.filter((invoice) => monthKeyFromTimestamp(invoice.createdAt.toISOString()) === month).length
          if (used >= limit) {
            throw new ServiceError(
              `${planName(asPlan(user.plan))} includes ${limit} invoices a month, and this month is full. You can still edit invoices you already created.`,
            )
          }
        }
      }

      let client = await tx.client.findFirst({
        where: { userId, name: { equals: clientName, mode: "insensitive" } },
      })
      if (!client) {
        client = await tx.client.create({
          data: {
            id: uid("cli"),
            userId,
            name: clientName,
            email: "",
            address: "",
            currency: draft.currency,
          },
        })
      }

      const invoiceId = existing?.id ?? uid("inv")
      const numbers = await tx.invoice.findMany({ where: { userId }, select: { number: true } })
      const number = existing?.number ?? nextInvoiceNumber(numbers.map((row) => ({ number: row.number }) as Invoice))
      const itemData = items.map((item, position) => ({
        id: uid("li"),
        description: item.description,
        quantity: item.quantity,
        rate: item.rate,
        taxRate: item.taxRate,
        position,
      }))

      if (existing) {
        await tx.lineItem.deleteMany({ where: { invoiceId } })
        await tx.invoice.update({
          where: { id: invoiceId },
          data: {
            businessId: draft.businessId,
            clientId: client.id,
            status,
            currency: draft.currency,
            issueDate: draft.issueDate,
            dueDate: draft.dueDate,
            taxRate,
            discountRate,
            discountAmount,
            shippingAmount,
            exchangeRate,
            exchangeCurrency,
            issuerName: draft.issuerName.trim(),
            notes: draft.notes.trim(),
            prompt: draft.prompt?.trim() || null,
            items: { create: itemData },
          },
        })
      } else {
        await tx.invoice.create({
          data: {
            id: invoiceId,
            userId,
            businessId: draft.businessId,
            clientId: client.id,
            number,
            status,
            currency: draft.currency,
            issueDate: draft.issueDate,
            dueDate: draft.dueDate,
            taxRate,
            discountRate,
            discountAmount,
            shippingAmount,
            exchangeRate,
            exchangeCurrency,
            issuerName: draft.issuerName.trim(),
            notes: draft.notes.trim(),
            prompt: draft.prompt?.trim() || null,
            items: { create: itemData },
          },
        })
      }
      return invoiceId
    })
    return done(userId, id)
  } catch (error) {
    if (error instanceof ServiceError) return fail(error.message)
    throw error
  }
}

export async function deleteInvoice(userId: string, id: string): Promise<MutationResult> {
  const invoice = await prisma.invoice.findFirst({ where: { id, userId } })
  if (!invoice) return fail("That invoice is no longer on this account.")
  await prisma.invoice.delete({ where: { id: invoice.id } })
  return done(userId)
}

export async function saveClient(
  userId: string,
  input: { id?: string; name: string; email: string; address: string; currency: Currency },
): Promise<MutationResult> {
  const name = input.name.trim()
  if (!name) return fail("Add a client name.")
  if (!isCurrency(input.currency)) return fail("Choose USD or EUR.")
  const duplicate = await prisma.client.findFirst({
    where: {
      userId,
      name: { equals: name, mode: "insensitive" },
      ...(input.id ? { NOT: { id: input.id } } : {}),
    },
  })
  if (duplicate) return fail("A client with that name already exists.")

  if (input.id) {
    const existing = await prisma.client.findFirst({ where: { id: input.id, userId } })
    if (!existing) return fail("That client is no longer on this account.")
    await prisma.client.update({
      where: { id: existing.id },
      data: { name, email: input.email.trim(), address: input.address.trim(), currency: input.currency },
    })
  } else {
    await prisma.client.create({
      data: {
        id: uid("cli"),
        userId,
        name,
        email: input.email.trim(),
        address: input.address.trim(),
        currency: input.currency,
      },
    })
  }
  return done(userId)
}

export async function deleteClient(userId: string, id: string): Promise<MutationResult> {
  const client = await prisma.client.findFirst({ where: { id, userId } })
  if (!client) return fail("That client is no longer on this account.")
  const used = await prisma.invoice.count({ where: { userId, clientId: id } })
  if (used > 0) return fail("This client still has invoices. Delete or reassign those first.")
  await prisma.client.delete({ where: { id } })
  return done(userId)
}

export async function saveBusiness(userId: string, input: Business): Promise<MutationResult> {
  const name = input.name.trim()
  if (!name) return fail("Add a business name.")
  if (!isCurrency(input.defaultCurrency)) return fail("Choose USD or EUR.")
  const taxRate = Number(input.defaultTaxRate) || 0
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return fail("Tax rate must be between 0 and 100.")
  const existing = await prisma.business.findFirst({ where: { id: input.id, userId } })
  if (!existing) return fail("That business is not on this account.")
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const requestedAccent = typeof input.accent === "string" && /^#[0-9a-fA-F]{6}$/.test(input.accent) ? input.accent : existing.accent
  const accent = planAllows(asPlan(user.plan), "brand") ? requestedAccent : existing.accent
  await prisma.business.update({
    where: { id: existing.id },
    data: {
      name,
      email: input.email.trim(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      taxId: input.taxId.trim(),
      defaultCurrency: input.defaultCurrency,
      defaultTaxRate: taxRate,
      paymentInstructions: input.paymentInstructions.trim(),
      accent,
    },
  })
  return done(userId)
}

export async function createBusiness(userId: string): Promise<MutationResult> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const plan = asPlan(user.plan)
  const limit = PLAN_LIMITS[plan].businesses
  const count = await prisma.business.count({ where: { userId } })
  if (count >= limit) {
    const noun = limit === 1 ? "profile" : "profiles"
    return fail(`${planName(plan)} includes ${limit} business ${noun}.`)
  }
  const id = uid("biz")
  await prisma.$transaction([
    prisma.business.create({ data: { ...blankBusiness(id, "New business"), userId } }),
    prisma.user.update({ where: { id: userId }, data: { activeBusinessId: id } }),
  ])
  return done(userId)
}

export async function setActiveBusiness(userId: string, id: string): Promise<MutationResult> {
  const business = await prisma.business.findFirst({ where: { id, userId } })
  if (!business) return fail("That business is not on this account.")
  await prisma.user.update({ where: { id: userId }, data: { activeBusinessId: id } })
  return done(userId)
}

export async function setPlan(userId: string, plan: PlanId): Promise<MutationResult> {
  if (plan !== "starter" && plan !== "professional" && plan !== "business") return fail("Choose a plan.")
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { plan } }),
    prisma.subscription.update({ where: { userId }, data: { plan } }),
  ])
  return done(userId)
}

export async function setOwnerName(userId: string, ownerName: string): Promise<MutationResult> {
  const name = ownerName.trim()
  if (!name) return fail("Add your name.")
  await prisma.user.update({ where: { id: userId }, data: { name } })
  return done(userId)
}

export async function dismissWelcome(userId: string): Promise<MutationResult> {
  await prisma.user.update({ where: { id: userId }, data: { welcomeSeen: true } })
  return done(userId)
}

export async function resetSample(userId: string): Promise<MutationResult> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const seed = personalizeSeed(createSeed(new Date()), user.name)
  seed.plan = "professional"
  seed.welcomeSeen = user.welcomeSeen
  await replaceWorkspace(userId, seed)
  return done(userId)
}

export async function startFresh(userId: string): Promise<MutationResult> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const id = uid("biz")
  const first = user.name.trim().split(/\s+/)[0] || "My"
  const next: Workspace = {
    version: 1,
    ownerName: user.name,
    plan: asPlan(user.plan),
    welcomeSeen: true,
    activeBusinessId: id,
    businesses: [blankBusiness(id, `${first}'s business`)],
    clients: [],
    invoices: [],
  }
  await replaceWorkspace(userId, next)
  return done(userId)
}
