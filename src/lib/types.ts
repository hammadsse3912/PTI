export type Currency = "USD" | "EUR"

export type PlanId = "starter" | "professional" | "business"

export type InvoiceStatus = "draft" | "sent" | "paid"

export type DisplayStatus = InvoiceStatus | "overdue"

export type Business = {
  id: string
  name: string
  email: string
  phone: string
  address: string
  taxId: string
  defaultCurrency: Currency
  defaultTaxRate: number
  paymentInstructions: string
  accent: string
}

export type Client = {
  id: string
  name: string
  email: string
  address: string
  currency: Currency
}

export type LineItem = {
  id: string
  description: string
  quantity: number
  rate: number
  taxRate: number
}

export type Invoice = {
  id: string
  number: string
  businessId: string
  clientId: string
  status: InvoiceStatus
  currency: Currency
  issueDate: string
  dueDate: string
  taxRate: number
  discountRate: number
  discountAmount: number
  shippingAmount: number
  exchangeRate: number
  exchangeCurrency: Currency | ""
  issuerName: string
  items: LineItem[]
  notes: string
  prompt?: string
  createdAt: string
  updatedAt: string
}

export type Workspace = {
  version: 1
  ownerName: string
  plan: PlanId
  welcomeSeen: boolean
  activeBusinessId: string
  businesses: Business[]
  clients: Client[]
  invoices: Invoice[]
}

export type Draft = {
  id?: string
  businessId: string
  clientId: string | null
  clientName: string
  currency: Currency
  currencyLocked: boolean
  taxRate: number
  discountRate: number
  discountAmount: number
  shippingAmount: number
  exchangeRate: number
  exchangeCurrency: Currency | ""
  issuerName: string
  issueDate: string
  dueDate: string
  items: LineItem[]
  notes: string
  prompt?: string
}
