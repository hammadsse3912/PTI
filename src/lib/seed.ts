import { addDays, atNoon, shiftMonth, todayISO } from "@/lib/format"
import type { Invoice, LineItem, Workspace } from "@/lib/types"

export function createSeed(now: Date): Workspace {
  const today = todayISO(now)
  const businessId = "biz_northline"

  const line = (id: string, description: string, quantity: number, rate: number): LineItem => ({
    id,
    description,
    quantity,
    rate,
    taxRate: 0,
  })

  const invoice = (
    input: Omit<
      Invoice,
      | "createdAt"
      | "updatedAt"
      | "notes"
      | "discountRate"
      | "discountAmount"
      | "shippingAmount"
      | "exchangeRate"
      | "exchangeCurrency"
      | "issuerName"
    > & {
      notes?: string
    },
  ): Invoice => ({
    notes: "",
    discountRate: 0,
    discountAmount: 0,
    shippingAmount: 0,
    exchangeRate: 0,
    exchangeCurrency: "",
    issuerName: "",
    ...input,
    createdAt: atNoon(input.issueDate),
    updatedAt: atNoon(input.issueDate),
  })

  const invoices: Invoice[] = [
    invoice({
      id: "inv_1038",
      number: "PTI-1038",
      businessId,
      clientId: "cli_acme",
      status: "paid",
      currency: "USD",
      issueDate: shiftMonth(today, -5, 8),
      dueDate: addDays(shiftMonth(today, -5, 8), 30),
      taxRate: 0,
      items: [line("inv_1038_li", "Website audit", 1, 4800)],
    }),
    invoice({
      id: "inv_1039",
      number: "PTI-1039",
      businessId,
      clientId: "cli_lumen",
      status: "paid",
      currency: "EUR",
      issueDate: shiftMonth(today, -4, 8),
      dueDate: addDays(shiftMonth(today, -4, 8), 15),
      taxRate: 20,
      items: [line("inv_1039_li", "Art direction", 16, 140)],
      notes: "VAT included at the French standard rate.",
    }),
    invoice({
      id: "inv_1040",
      number: "PTI-1040",
      businessId,
      clientId: "cli_juniper",
      status: "paid",
      currency: "USD",
      issueDate: shiftMonth(today, -3, 8),
      dueDate: addDays(shiftMonth(today, -3, 8), 21),
      taxRate: 0,
      items: [line("inv_1040_li", "Brand sprint", 4, 1600)],
    }),
    invoice({
      id: "inv_1041",
      number: "PTI-1041",
      businessId,
      clientId: "cli_brightpath",
      status: "paid",
      currency: "EUR",
      issueDate: shiftMonth(today, -2, 8),
      dueDate: addDays(shiftMonth(today, -2, 8), 14),
      taxRate: 19,
      items: [line("inv_1041_li", "Product workshop", 12, 150)],
    }),
    invoice({
      id: "inv_1042",
      number: "PTI-1042",
      businessId,
      clientId: "cli_acme",
      status: "paid",
      currency: "USD",
      issueDate: shiftMonth(today, -1, 8),
      dueDate: addDays(shiftMonth(today, -1, 8), 30),
      taxRate: 0,
      items: [line("inv_1042_li", "Quarterly consulting", 24, 150)],
      notes: "Thank you for the continued work this quarter.",
    }),
    invoice({
      id: "inv_1043",
      number: "PTI-1043",
      businessId,
      clientId: "cli_juniper",
      status: "sent",
      currency: "USD",
      issueDate: addDays(today, -1),
      dueDate: addDays(today, 20),
      taxRate: 0,
      items: [line("inv_1043_li", "Campaign landing page", 2, 950)],
    }),
    invoice({
      id: "inv_1044",
      number: "PTI-1044",
      businessId,
      clientId: "cli_brightpath",
      status: "sent",
      currency: "EUR",
      issueDate: addDays(today, -3),
      dueDate: addDays(today, -1),
      taxRate: 19,
      items: [line("inv_1044_li", "Research interviews", 14, 130)],
    }),
    invoice({
      id: "inv_1045",
      number: "PTI-1045",
      businessId,
      clientId: "cli_lumen",
      status: "draft",
      currency: "EUR",
      issueDate: today,
      dueDate: addDays(today, 15),
      taxRate: 20,
      items: [line("inv_1045_li", "Identity system", 1, 2400)],
      prompt: "Identity system for Lumen Atelier, €2,400, plus 20% VAT, net 15",
    }),
  ]

  return {
    version: 1,
    ownerName: "Alex Rivera",
    plan: "professional",
    welcomeSeen: false,
    activeBusinessId: businessId,
    businesses: [
      {
        id: businessId,
        name: "Northline Studio",
        email: "hello@northline.studio",
        phone: "(512) 555-0148",
        address: "418 Congress Ave, Suite 200\nAustin, TX 78701",
        taxId: "EIN 84-2291840",
        defaultCurrency: "USD",
        defaultTaxRate: 0,
        paymentInstructions: "Payment by bank transfer. Please reference the invoice number.",
        accent: "#1c6b4a",
      },
    ],
    clients: [
      {
        id: "cli_acme",
        name: "Acme Corp",
        email: "ap@acme.example",
        address: "200 Park Avenue\nNew York, NY 10166",
        currency: "USD",
      },
      {
        id: "cli_lumen",
        name: "Lumen Atelier",
        email: "studio@lumen.example",
        address: "14 Rue des Archives\n75004 Paris",
        currency: "EUR",
      },
      {
        id: "cli_brightpath",
        name: "Brightpath Labs",
        email: "finance@brightpath.example",
        address: "Warschauer Str. 12\n10243 Berlin",
        currency: "EUR",
      },
      {
        id: "cli_juniper",
        name: "Juniper & Co",
        email: "hello@juniper.example",
        address: "233 N Michigan Ave\nChicago, IL 60601",
        currency: "USD",
      },
    ],
    invoices,
  }
}
