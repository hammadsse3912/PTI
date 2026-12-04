import { formatDisplay, formatMoney, formatQty } from "@/lib/format"
import { summarize } from "@/lib/totals"
import type { Business, Currency, DisplayStatus } from "@/lib/types"
import type { LineItem } from "@/lib/types"

export function InvoiceDocument({
  business,
  clientName,
  clientEmail,
  clientAddress,
  number,
  status,
  currency,
  issueDate,
  dueDate,
  taxRate,
  discountRate = 0,
  discountAmount = 0,
  shippingAmount = 0,
  exchangeRate = 0,
  exchangeCurrency = "",
  items,
  notes,
  accent,
  printable = false,
}: {
  business: Pick<Business, "name" | "email" | "phone" | "address" | "taxId" | "paymentInstructions">
  clientName: string
  clientEmail?: string
  clientAddress?: string
  number: string
  status?: DisplayStatus
  currency: Currency
  issueDate: string
  dueDate: string
  taxRate: number
  discountRate?: number
  discountAmount?: number
  shippingAmount?: number
  exchangeRate?: number
  exchangeCurrency?: Currency | ""
  items: (Pick<LineItem, "description" | "quantity" | "rate"> & { taxRate?: number })[]
  notes?: string
  accent: string
  printable?: boolean
}) {
  const totals = summarize(items, taxRate, discountRate, discountAmount, shippingAmount)
  const stamp = status === "draft" || status === "paid" || status === "overdue" ? status : null
  const visibleItems = items.filter((item) => item.description.trim())
  const lineTax = visibleItems.some((item) => (item.taxRate ?? 0) > 0)
  const share = totals.subtotal === 0 ? 0 : totals.taxable / totals.subtotal

  return (
    <article
      id={printable ? "invoice-sheet" : undefined}
      className="sheet overflow-hidden"
      style={{ borderTop: `6px solid ${accent}` }}
    >
      <div className="px-6 py-6 sm:px-8 sm:py-8">
        <header className="flex items-start justify-between gap-6">
          <div>
            <p className="font-serif text-3xl tracking-tight">{business.name || "Your business"}</p>
            <div className="mt-3 space-y-0.5 text-sm leading-5 text-muted">
              {business.address.split("\n").filter(Boolean).map((line, index) => (
                <p key={`${line}-${index}`}>{line}</p>
              ))}
              {business.email ? <p>{business.email}</p> : null}
              {business.phone ? <p>{business.phone}</p> : null}
              {business.taxId ? <p>{business.taxId}</p> : null}
            </div>
          </div>
          <div className="text-right">
            <p className="font-serif text-sm uppercase tracking-[0.18em] text-muted">Invoice</p>
            <p className="mt-1 font-serif text-2xl tracking-tight">{number}</p>
            {stamp ? (
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">{stamp}</p>
            ) : null}
          </div>
        </header>

        <div className="mt-8 grid gap-6 border-y border-line py-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Bill to</p>
            <p className="mt-2 font-medium">{clientName || "Client"}</p>
            {clientAddress ? (
              <div className="mt-1 text-sm leading-5 text-muted">
                {clientAddress.split("\n").filter(Boolean).map((line, index) => (
                  <p key={`${line}-${index}`}>{line}</p>
                ))}
              </div>
            ) : null}
            {clientEmail ? <p className="text-sm text-muted">{clientEmail}</p> : null}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Issued</p>
            <p className="mt-2">{formatDisplay(issueDate)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Due</p>
            <p className="mt-2">{formatDisplay(dueDate)}</p>
          </div>
        </div>

        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-[0.14em] text-muted">
              <th className="py-2 font-semibold">Description</th>
              <th className="py-2 text-right font-semibold">Qty</th>
              <th className="py-2 text-right font-semibold">Rate</th>
              {lineTax ? <th className="py-2 text-right font-semibold">Tax</th> : null}
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {visibleItems.length === 0 ? (
              <tr>
                <td className="py-4 text-muted" colSpan={lineTax ? 5 : 4}>
                  Line items will appear here.
                </td>
              </tr>
            ) : (
              visibleItems.map((item, index) => (
                <tr key={`${item.description}-${index}`} className="border-b border-line/80">
                  <td className="py-3 pr-4">{item.description}</td>
                  <td className="py-3 text-right tabular-nums">{formatQty(item.quantity)}</td>
                  <td className="py-3 text-right tabular-nums">{formatMoney(item.rate, currency)}</td>
                  {lineTax ? (
                    <td className="py-3 text-right tabular-nums">
                      {formatMoney(item.quantity * item.rate * share * ((item.taxRate ?? 0) / 100), currency)}{" "}
                      <span className="text-muted">{trimTax(item.taxRate ?? 0)}%</span>
                    </td>
                  ) : null}
                  <td className="py-3 text-right tabular-nums">{formatMoney(item.quantity * item.rate, currency)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between gap-6">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(totals.subtotal, currency)}</dd>
            </div>
            {totals.discount > 0 ? (
              <div className="flex justify-between gap-6">
                <dt className="text-muted">{discountRate > 0 ? `Discount ${trimTax(discountRate)}%` : "Discount"}</dt>
                <dd className="tabular-nums">-{formatMoney(totals.discount, currency)}</dd>
              </div>
            ) : null}
            {totals.discount > 0 || totals.shipping > 0 ? (
              <div className="flex justify-between gap-6">
                <dt className="text-muted">Taxable amount</dt>
                <dd className="tabular-nums">{formatMoney(totals.taxable, currency)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-6">
              <dt className="text-muted">{lineTax ? "Tax" : `Tax ${trimTax(taxRate)}%`}</dt>
              <dd className="tabular-nums">{formatMoney(totals.tax, currency)}</dd>
            </div>
            {totals.shipping > 0 ? (
              <div className="flex justify-between gap-6">
                <dt className="text-muted">Shipping</dt>
                <dd className="tabular-nums">{formatMoney(totals.shipping, currency)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-6 border-t border-ink pt-2 font-serif text-2xl">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatMoney(totals.total, currency)}</dd>
            </div>
            {exchangeRate > 0 && exchangeCurrency ? (
              <div className="flex justify-between gap-6 text-muted">
                <dt>
                  Approximate {exchangeCurrency}
                  <span className="mt-1 block text-xs">
                    1 {currency} = {new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(exchangeRate)} {exchangeCurrency}
                  </span>
                </dt>
                <dd className="tabular-nums">{formatMoney(totals.total * exchangeRate, exchangeCurrency)}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        {notes ? <p className="mt-8 max-w-xl text-sm leading-6 text-muted">{notes}</p> : null}
        {business.paymentInstructions ? (
          <p className="mt-6 max-w-xl border-t border-line pt-4 text-sm leading-6 text-muted">
            {business.paymentInstructions}
          </p>
        ) : null}
      </div>
    </article>
  )
}

function trimTax(value: number) {
  if (!Number.isFinite(value)) return "0"
  return Number.isInteger(value) ? String(value) : String(value)
}
