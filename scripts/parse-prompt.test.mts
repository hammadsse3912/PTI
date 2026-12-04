import assert from "node:assert/strict"
import { parseInvoicePrompt } from "../src/lib/parse-prompt.ts"
import { summarize } from "../src/lib/totals.ts"

const today = "2026-12-04"
const knownClients = ["Acme Corp", "Lumen Atelier", "Brightpath Labs", "Juniper & Co"]

function expectItems(
  actual: { description: string; quantity: number; rate: number; taxRate: number }[],
  expected: { description: string; quantity: number; rate: number; taxRate?: number }[],
) {
  assert.deepEqual(
    actual,
    expected.map((item) => ({ taxRate: 0, ...item })),
  )
}

function parse(input: string, extras: { defaultTaxRate?: number; defaultCurrency?: "USD" | "EUR" } = {}) {
  return parseInvoicePrompt(input, {
    today,
    knownClients,
    defaultCurrency: extras.defaultCurrency ?? "USD",
    defaultTaxRate: extras.defaultTaxRate ?? 0,
  })
}

const consulting = parse("10 hours of consulting for Acme Corp at $120/hour, due in 30 days")
assert.equal(consulting.clientName, "Acme Corp")
assert.equal(consulting.currency, "USD")
assert.equal(consulting.dueDate, "2027-01-03")
assert.equal(consulting.taxRate, 0)
expectItems(consulting.items, [{ description: "Consulting", quantity: 10, rate: 120 }])

const logo = parse("Logo redesign for Lumen Atelier, €2,400, plus 20% VAT, net 15")
assert.equal(logo.clientName, "Lumen Atelier")
assert.equal(logo.currency, "EUR")
assert.equal(logo.taxRate, 20)
assert.equal(logo.dueDate, "2026-12-19")
expectItems(logo.items, [{ description: "Logo redesign", quantity: 1, rate: 2400 }])

const workshop = parse(
  "3 days on-site workshop at $900/day and 5 hours of follow-up at $150/hour for Brightpath Labs, due December 20",
)
assert.equal(workshop.clientName, "Brightpath Labs")
assert.equal(workshop.currency, "USD")
assert.equal(workshop.dueDate, "2026-12-20")
expectItems(workshop.items, [
  { description: "On-site workshop", quantity: 3, rate: 900 },
  { description: "Follow-up", quantity: 5, rate: 150 },
])

const pages = parse("Website copywriting, 8 pages at $350 each for Juniper & Co, due in 14 days")
assert.equal(pages.clientName, "Juniper & Co")
assert.equal(pages.dueDate, "2026-12-18")
expectItems(pages.items, [{ description: "Website copywriting", quantity: 8, rate: 350 }])

const strategy = parse("Invoice Acme for brand strategy, $1,500, due in 14 days, tax 8.25%")
assert.equal(strategy.clientName, "Acme Corp")
assert.equal(strategy.taxRate, 8.25)
assert.equal(strategy.dueDate, "2026-12-18")
expectItems(strategy.items, [{ description: "Brand strategy", quantity: 1, rate: 1500 }])

const spoken = parse("10 hrs consulting for acme corp at 120 dollars an hour")
assert.equal(spoken.clientName, "Acme Corp")
assert.equal(spoken.currency, "USD")
assert.equal(spoken.dueExplicit, false)
expectItems(spoken.items, [{ description: "Consulting", quantity: 10, rate: 120 }])

const profileTax = parse("2 days of facilitation for Juniper & Co at $800/day", { defaultTaxRate: 8.25 })
assert.equal(profileTax.taxRate, 8.25)
assert.equal(profileTax.taxExplicit, false)
assert.ok(profileTax.warnings.some((warning) => warning.includes("8.25")))

const labeled = parse(
  "Create an invoice for John Smith from ABC Technologies. The service is Website Development. Quantity: 1 Rate: $1,500 Invoice date: December 4, 2026 Due date: December 14, 2026. Include a professional invoice layout.",
)
assert.equal(labeled.clientName, "John Smith, ABC Technologies")
assert.equal(labeled.currency, "USD")
assert.equal(labeled.issueDate, "2026-12-04")
assert.equal(labeled.dueDate, "2026-12-14")
assert.equal(labeled.taxRate, 0)
expectItems(labeled.items, [{ description: "Website Development", quantity: 1, rate: 1500 }])

const equipment = parse(`Generate an invoice for Sarah Johnson.
Items:
1. Laptop - 2 units at $800 each
2. Wireless Mouse - 3 units at $25 each
3. Keyboard - 2 units at $45 each
Apply 5% discount and calculate the final total.`)
assert.equal(equipment.clientName, "Sarah Johnson")
assert.equal(equipment.currency, "USD")
assert.equal(equipment.discountRate, 5)
expectItems(equipment.items, [
  { description: "Laptop", quantity: 2, rate: 800 },
  { description: "Wireless Mouse", quantity: 3, rate: 25 },
  { description: "Keyboard", quantity: 2, rate: 45 },
])
assert.equal(summarize(equipment.items, equipment.taxRate, equipment.discountRate).total, 1676.75)

const developer = parse(`Create an invoice for a freelance software developer billing Tech Solutions Ltd.
React Development: 20 hours at $35/hour.
Backend API Development: 15 hours at $40/hour.
Database Configuration: 5 hours at $30/hour.
Add subtotal, 10% tax, and grand total.
Payment terms: Net 15 days.`)
assert.equal(developer.clientName, "Tech Solutions Ltd")
assert.equal(developer.currency, "USD")
assert.equal(developer.taxRate, 10)
assert.equal(developer.dueDate, "2026-12-19")
expectItems(developer.items, [
  { description: "React Development", quantity: 20, rate: 35 },
  { description: "Backend API Development", quantity: 15, rate: 40 },
  { description: "Database Configuration", quantity: 5, rate: 30 },
])
assert.equal(summarize(developer.items, developer.taxRate, developer.discountRate).total, 1595)

const restaurant = parse(`Generate a restaurant invoice for customer Michael Brown.
Items:
- Pizza: 2 x $15
- Burger: 3 x $12
- Soft Drinks: 4 x $3
- Dessert: 2 x $8
Apply 8% sales tax and show the final amount.`)
assert.equal(restaurant.clientName, "Michael Brown")
assert.equal(restaurant.currency, "USD")
assert.equal(restaurant.taxRate, 8)
expectItems(restaurant.items, [
  { description: "Pizza", quantity: 2, rate: 15 },
  { description: "Burger", quantity: 3, rate: 12 },
  { description: "Soft Drinks", quantity: 4, rate: 3 },
  { description: "Dessert", quantity: 2, rate: 8 },
])
assert.equal(summarize(restaurant.items, restaurant.taxRate, restaurant.discountRate).total, 101.52)

const marketing = parse(`Create an invoice for XYZ Marketing.
Services:
- Facebook Ads Management: $500
- Google Ads Management: $400
- SEO Optimization: $300
- Social Media Management: $250
Apply a $100 discount.
Payment due within 7 days.`)
assert.equal(marketing.clientName, "XYZ Marketing")
assert.equal(marketing.currency, "USD")
assert.equal(marketing.discountAmount, 100)
assert.equal(marketing.discountRate, 0)
assert.equal(marketing.dueDate, "2026-12-11")
expectItems(marketing.items, [
  { description: "Facebook Ads Management", quantity: 1, rate: 500 },
  { description: "Google Ads Management", quantity: 1, rate: 400 },
  { description: "SEO Optimization", quantity: 1, rate: 300 },
  { description: "Social Media Management", quantity: 1, rate: 250 },
])
assert.equal(summarize(marketing.items, marketing.taxRate, marketing.discountRate, marketing.discountAmount).total, 1350)

const construction = parse(`Create a construction invoice for Green Homes Ltd.
Materials:
- Cement: 50 bags at $8 each
- Bricks: 1000 units at $0.50 each
- Sand: 5 tons at $40 per ton
- Labor Charges: $1,200
Include a 5% tax and calculate the final invoice.`)
assert.equal(construction.clientName, "Green Homes Ltd")
assert.equal(construction.currency, "USD")
assert.equal(construction.taxRate, 5)
expectItems(construction.items, [
  { description: "Cement", quantity: 50, rate: 8 },
  { description: "Bricks", quantity: 1000, rate: 0.5 },
  { description: "Sand", quantity: 5, rate: 40 },
  { description: "Labor Charges", quantity: 1, rate: 1200 },
])
assert.equal(summarize(construction.items, construction.taxRate, construction.discountRate, construction.discountAmount).total, 2415)

const clinic = parse(`Generate an invoice for patient David Wilson from City Medical Clinic.
Consultation: $50
Blood Test: $35
X-Ray: $80
Medication: $45
Include the invoice date, payment status as unpaid, and total amount.`)
assert.equal(clinic.clientName, "David Wilson, City Medical Clinic")
assert.equal(clinic.issueDate, "2026-12-04")
assert.match(clinic.notes, /Unpaid/)
expectItems(clinic.items, [
  { description: "Consultation", quantity: 1, rate: 50 },
  { description: "Blood Test", quantity: 1, rate: 35 },
  { description: "X-Ray", quantity: 1, rate: 80 },
  { description: "Medication", quantity: 1, rate: 45 },
])
assert.equal(summarize(clinic.items, clinic.taxRate).total, 210)

const globalIt = parse(`Create an invoice for Global IT Services.
Product A: 5 units at $200 each.
Product B: 3 units at $150 each.
Product C: 2 units at $300 each.
Apply:
- 15% discount
- 8% sales tax after discount
- $50 shipping charge
Show subtotal, discount, taxable amount, tax, shipping, and final total separately.`)
assert.equal(globalIt.clientName, "Global IT Services")
assert.equal(globalIt.discountRate, 15)
assert.equal(globalIt.taxRate, 8)
assert.equal(globalIt.shippingAmount, 50)
expectItems(globalIt.items, [
  { description: "Product A", quantity: 5, rate: 200 },
  { description: "Product B", quantity: 3, rate: 150 },
  { description: "Product C", quantity: 2, rate: 300 },
])
const globalTotals = summarize(globalIt.items, globalIt.taxRate, globalIt.discountRate, globalIt.discountAmount, globalIt.shippingAmount)
assert.equal(globalTotals.subtotal, 2050)
assert.equal(globalTotals.discount, 307.5)
assert.equal(globalTotals.taxable, 1742.5)
assert.equal(globalTotals.tax, 139.4)
assert.equal(globalTotals.shipping, 50)
assert.equal(globalTotals.total, 1931.9)

const mixedTax = parse(`Generate an invoice with these items:
Software License: $500 with 10% tax.
Consulting Service: $300 with 5% tax.
Hardware: $700 with 15% tax.
Calculate tax separately for each item and provide the grand total.`)
assert.equal(mixedTax.taxRate, 0)
expectItems(mixedTax.items, [
  { description: "Software License", quantity: 1, rate: 500, taxRate: 10 },
  { description: "Consulting Service", quantity: 1, rate: 300, taxRate: 5 },
  { description: "Hardware", quantity: 1, rate: 700, taxRate: 15 },
])
assert.equal(summarize(mixedTax.items, mixedTax.taxRate).tax, 170)
assert.equal(summarize(mixedTax.items, mixedTax.taxRate).total, 1670)

const converted = parse(`Create an invoice for an international client.
Services:
- Web Development: €1,200
- UI/UX Design: €500
- Hosting Setup: €100
Generate the invoice in EUR and also show an approximate USD equivalent using an exchange rate of 1 EUR = 1.08 USD.`)
assert.equal(converted.clientName, "")
assert.equal(converted.currency, "EUR")
assert.equal(converted.exchangeCurrency, "USD")
assert.equal(converted.exchangeRate, 1.08)
expectItems(converted.items, [
  { description: "Web Development", quantity: 1, rate: 1200 },
  { description: "UI/UX Design", quantity: 1, rate: 500 },
  { description: "Hosting Setup", quantity: 1, rate: 100 },
])
assert.equal(summarize(converted.items, converted.taxRate).total, 1800)

const noClient = parse(`Create an invoice for website development services.
The total amount is $2,000.
Payment is due in 15 days.`)
assert.equal(noClient.clientName, "")
assert.equal(noClient.dueDate, "2026-12-19")
assert.ok(noClient.warnings.some((warning) => warning.includes("client")))
expectItems(noClient.items, [{ description: "Website development services", quantity: 1, rate: 2000 }])

const vague = parse("Make an invoice for John. He purchased some products last week for around $500.")
assert.equal(vague.clientName, "John")
expectItems(vague.items, [{ description: "Products", quantity: 1, rate: 500 }])
assert.ok(vague.warnings.some((warning) => warning.includes("approximate")))

const zeroQty = parse("Create an invoice with the following item: Laptop, quantity 0, unit price $1,000.")
expectItems(zeroQty.items, [{ description: "Laptop", quantity: 0, rate: 1000 }])
assert.equal(summarize(zeroQty.items, zeroQty.taxRate).total, 0)
assert.ok(zeroQty.warnings.some((warning) => warning.includes("quantity of 0")))

const credit = parse(`Generate an invoice for:
Website Design: 1 unit at $500.
Maintenance: 1 unit at -$100.`)
expectItems(credit.items, [
  { description: "Website Design", quantity: 1, rate: 500 },
  { description: "Maintenance", quantity: 1, rate: -100 },
])
assert.equal(summarize(credit.items, credit.taxRate).total, 400)
assert.ok(credit.warnings.some((warning) => warning.includes("credit")))

const contradiction = parse("Create an invoice with a subtotal of $1,000, apply a 20% discount, but make the final total $1,200.")
assert.equal(contradiction.discountRate, 20)
expectItems(contradiction.items, [{ description: "Services", quantity: 1, rate: 1000 }])
assert.equal(summarize(contradiction.items, contradiction.taxRate, contradiction.discountRate).total, 800)
assert.ok(contradiction.warnings.some((warning) => warning.includes("1,200") && warning.includes("800")))

const sarah = parse(
  "I recently completed a website for Sarah's clothing business. The project included frontend development for $800, backend development for $1,200, and deployment for $200. Give her 10% off because she is a returning customer. Make the invoice payable within 10 days.",
)
assert.equal(sarah.clientName, "Sarah's Clothing Business")
assert.equal(sarah.discountRate, 10)
assert.equal(sarah.dueDate, "2026-12-14")
assert.match(sarah.notes, /Returning customer/)
expectItems(sarah.items, [
  { description: "Frontend development", quantity: 1, rate: 800 },
  { description: "Backend development", quantity: 1, rate: 1200 },
  { description: "Deployment", quantity: 1, rate: 200 },
])
assert.equal(summarize(sarah.items, sarah.taxRate, sarah.discountRate).total, 1980)

const agency = parse(`Prepare a professional invoice from BrandFlux Digital Agency to Modern Retail Solutions.
Services:
- Social Media Strategy: $600
- Facebook Campaign Management: $450
- Google Ads Management: $550
- Monthly Reporting: $200
Add a 10% agency discount and 8% tax.
Include payment instructions, invoice number, issue date, due date, and professional payment terms.`)
assert.equal(agency.clientName, "Modern Retail Solutions")
assert.equal(agency.issuerName, "BrandFlux Digital Agency")
assert.equal(agency.discountRate, 10)
assert.equal(agency.taxRate, 8)
assert.equal(agency.issueDate, "2026-12-04")
expectItems(agency.items, [
  { description: "Social Media Strategy", quantity: 1, rate: 600 },
  { description: "Facebook Campaign Management", quantity: 1, rate: 450 },
  { description: "Google Ads Management", quantity: 1, rate: 550 },
  { description: "Monthly Reporting", quantity: 1, rate: 200 },
])
assert.equal(summarize(agency.items, agency.taxRate, agency.discountRate).total, 1749.6)

const hours = parse(`Generate an invoice for a software development project.
Developer worked:
- Monday: 6 hours
- Tuesday: 8 hours
- Wednesday: 5 hours
- Thursday: 7 hours
- Friday: 4 hours
Hourly rate is $25.
Add 5% tax and calculate the total payable.`)
assert.equal(hours.taxRate, 5)
expectItems(hours.items, [
  { description: "Monday", quantity: 6, rate: 25 },
  { description: "Tuesday", quantity: 8, rate: 25 },
  { description: "Wednesday", quantity: 5, rate: 25 },
  { description: "Thursday", quantity: 7, rate: 25 },
  { description: "Friday", quantity: 4, rate: 25 },
])
assert.equal(summarize(hours.items, hours.taxRate).total, 787.5)

const missing = parse("Need to bill someone soon")
assert.equal(missing.clientName, "")
assert.equal(missing.items.length, 0)

console.log("parse-prompt: 26 cases passed")
