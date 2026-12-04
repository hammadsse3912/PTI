import type { Metadata } from "next"
import Link from "next/link"
import { SiteFooter, SiteHeader } from "@/components/site"
import { PLAN_CATALOG } from "@/lib/plans"

export const metadata: Metadata = {
  title: "Pricing",
  description: "Starter is free. Professional is $15 a month. Business is $39 a month.",
}

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pb-20">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-pine">Pricing</p>
        <h1 className="mt-3 max-w-2xl font-serif text-5xl leading-[0.95] tracking-tight md:text-6xl">
          Pay for the month you actually bill.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
          A free plan for a first few invoices. Paid plans for unlimited billing, sentence drafting, branding, and more
          than one business.
        </p>
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLAN_CATALOG.map((plan) => (
            <article key={plan.id} className="flex flex-col border border-line bg-sheet p-6">
              <p className="text-sm text-muted">{plan.who}</p>
              <h2 className="mt-2 font-serif text-4xl tracking-tight">{plan.name}</h2>
              <p className="mt-4 font-serif text-5xl tracking-tight">
                {plan.price}
                <span className="font-sans text-base text-muted">{plan.cadence}</span>
              </p>
              <ul className="mt-6 flex-1 space-y-2 text-sm leading-6">
                {plan.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <Link href="/app/plans" className="btn btn-primary mt-8">
                {plan.price === "Free" ? "Start free" : "Use in the preview"}
              </Link>
            </article>
          ))}
        </div>
        <article className="mt-4 border border-line bg-paper-deep/40 p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted">High-volume organizations</p>
              <h2 className="mt-1 font-serif text-4xl tracking-tight">Enterprise</h2>
            </div>
            <p className="font-serif text-3xl">Custom</p>
          </div>
          <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <li>API access</li>
            <li>Custom integrations</li>
            <li>Service level agreement</li>
            <li>Dedicated onboarding</li>
          </ul>
        </article>
        <p className="mt-8 max-w-2xl text-sm leading-6 text-muted">
          Plans are stored on your account. Switching a plan changes what the workspace allows. It does not charge a
          card. Team seats, priority support, and the Enterprise offer are described here and are not built into the
          app yet.
        </p>
      </main>
      <SiteFooter />
    </>
  )
}
