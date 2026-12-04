import Link from "next/link"
import { InvoiceDocument } from "@/components/invoice-document"
import { PromptLauncher } from "@/components/prompt-launcher"
import { SiteFooter, SiteHeader } from "@/components/site"
import { PLAN_CATALOG } from "@/lib/plans"

const exampleBusiness = {
  name: "Northline Studio",
  email: "hello@northline.studio",
  phone: "",
  address: "418 Congress Ave\nAustin, TX 78701",
  taxId: "EIN 84-2291840",
  paymentInstructions: "Payment by bank transfer. Please reference the invoice number.",
}

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pb-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:pb-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-pine">Invoicing for independent work</p>
            <h1 className="mt-4 font-serif text-5xl leading-[0.95] tracking-tight md:text-7xl">
              Describe the work.
              <br />
              <span className="italic text-pine">Send the invoice.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
              PromptToInvoice turns a sentence about what you did into a finished invoice — line items, tax, currency,
              and a due date — for freelancers and small teams in the US and Europe.
            </p>
            <div className="mt-8 max-w-xl">
              <PromptLauncher />
              <p className="mt-3 text-sm text-muted">Sign in to open your workspace. Invoices are saved to your account.</p>
            </div>
          </div>
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Example</p>
            <InvoiceDocument
              business={exampleBusiness}
              clientName="Acme Corp"
              clientAddress={"200 Park Avenue\nNew York, NY 10166"}
              number="PTI-1042"
              currency="USD"
              issueDate="2026-12-04"
              dueDate="2027-01-03"
              taxRate={0}
              accent="#1c6b4a"
              items={[{ description: "Consulting", quantity: 10, rate: 120 }]}
              notes="Thank you. Please reference the invoice number with payment."
            />
          </div>
        </section>

        <section className="border-y border-line">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-px bg-line md:grid-cols-4">
            {[
              ["US & Europe", "First markets"],
              ["USD / EUR", "Native currencies"],
              ["A sentence", "From prompt to draft"],
              ["Free to start", "5 invoices a month"],
            ].map(([title, detail]) => (
              <div key={title} className="bg-paper px-6 py-6">
                <p className="font-serif text-2xl tracking-tight">{title}</p>
                <p className="mt-1 text-sm text-muted">{detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-20 md:grid-cols-3">
          {[
            ["Write it plainly", "“10 hours for Acme at $120, due in 30 days” is enough to start a draft."],
            ["Keep the record", "Edit the draft, then track it as sent, paid, or overdue."],
            ["See the month", "Outstanding, collected, and who still owes you — in USD and EUR."],
          ].map(([title, body], index) => (
            <article key={title}>
              <p className="font-serif text-sm text-gold">0{index + 1}</p>
              <h2 className="mt-2 font-serif text-3xl tracking-tight">{title}</h2>
              <p className="mt-3 leading-7 text-muted">{body}</p>
            </article>
          ))}
        </section>

        <section className="border-t border-line">
          <div className="mx-auto w-full max-w-6xl px-6 py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-4xl tracking-tight">Simple plans</h2>
                <p className="mt-2 max-w-lg text-muted">
                  Start free. Move up when you want unlimited invoices, sentence drafting, and more than one brand.
                </p>
              </div>
              <Link href="/pricing" className="text-sm font-semibold text-pine">
                Compare plans
              </Link>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {PLAN_CATALOG.map((plan) => (
                <article key={plan.id} className="border border-line bg-sheet p-5">
                  <p className="text-sm text-muted">{plan.who}</p>
                  <h3 className="mt-2 font-serif text-3xl">{plan.name}</h3>
                  <p className="mt-3 font-serif text-4xl tracking-tight">
                    {plan.price}
                    <span className="font-sans text-base text-muted">{plan.cadence}</span>
                  </p>
                  <ul className="mt-4 space-y-2 text-sm leading-6">
                    {plan.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
