"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Wordmark } from "@/components/wordmark"
import { planName, PLAN_LIMITS } from "@/lib/plans"
import { dismissWelcome, markSignedOut, setActiveBusiness } from "@/lib/store"
import type { Workspace } from "@/lib/types"
import { activeBusiness, allowance } from "@/lib/workspace"

const links = [
  { href: "/app", label: "Dashboard" },
  { href: "/app/compose", label: "New invoice" },
  { href: "/app/invoices", label: "Invoices" },
  { href: "/app/clients", label: "Clients" },
  { href: "/app/business", label: "Business" },
  { href: "/app/plans", label: "Plan" },
]

export function AppShell({
  state,
  email,
  children,
}: {
  state: Workspace
  email: string | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const business = activeBusiness(state)
  const { used, limit } = allowance(state)
  const usage = Number.isFinite(limit) ? `${used} of ${limit} this month` : `${used} this month`

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-sheet focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside className="app-chrome border-b border-line bg-paper md:fixed md:inset-y-0 md:flex md:w-60 md:flex-col md:border-r md:border-b-0">
        <div className="px-5 py-5">
          <Wordmark href="/app" />
          {state.businesses.length > 1 ? (
            <label className="mt-4 block text-xs text-muted">
              Business
              <select
                className="mt-1 w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm text-ink"
                value={state.activeBusinessId}
                onChange={(event) => void setActiveBusiness(event.target.value)}
              >
                {state.businesses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="mt-4 text-sm font-medium">{business.name}</p>
          )}
          <p className="mt-1 text-xs text-muted">
            {planName(state.plan)} · {usage}
          </p>
        </div>
        <nav className="flex max-w-full flex-wrap gap-1 px-3 pb-3 md:flex-col md:flex-nowrap md:px-3">
          {links.map((link) => {
            const active = link.href === "/app" ? pathname === "/app" : pathname.startsWith(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-2 text-sm whitespace-nowrap ${active ? "bg-ink text-paper" : "text-ink hover:bg-paper-deep"}`}
              >
                {link.label}
              </Link>
            )
          })}
          <button
            type="button"
            className="rounded-md px-3 py-2 text-left text-sm text-muted hover:bg-paper-deep hover:text-ink"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </nav>
        <div className="mt-auto hidden px-5 py-5 text-sm md:block">
          <p className="font-medium">{state.ownerName}</p>
          {email ? <p className="mt-1 truncate text-xs text-muted">{email}</p> : null}
          <Link href="/" className="mt-1 inline-block text-muted hover:text-ink">
            View site
          </Link>
          {!PLAN_LIMITS[state.plan].generation ? (
            <p className="mt-3 text-xs leading-5 text-muted">Sentence drafting is on Professional.</p>
          ) : null}
        </div>
      </aside>
      <div className="app-main md:pl-60">
        {!state.welcomeSeen ? (
          <div className="no-print flex items-start justify-between gap-4 border-b border-line bg-paper-deep/70 px-5 py-3 text-sm leading-6 md:px-10">
            <p>
              {business.name} is saved to your account. You’re on the {planName(state.plan)} plan.
            </p>
            <button type="button" className="shrink-0 text-muted hover:text-ink" onClick={() => void dismissWelcome()}>
              Dismiss
            </button>
          </div>
        ) : null}
        <main id="main" className="px-5 py-8 md:px-10 md:py-10">
          {children}
        </main>
      </div>
    </div>
  )

  async function signOut() {
    const response = await fetch("/api/auth/logout", { method: "POST" })
    if (!response.ok) return
    markSignedOut()
    router.replace("/login")
  }
}
