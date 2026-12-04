import Link from "next/link"
import { Wordmark } from "@/components/wordmark"

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-6">
      <Wordmark href="/" />
      <nav className="flex items-center gap-5 text-sm">
        <Link href="/pricing" className="text-muted hover:text-ink">
          Pricing
        </Link>
        <Link href="/login" className="text-muted hover:text-ink">
          Sign in
        </Link>
        <Link href="/app" className="btn btn-primary">
          Open workspace
        </Link>
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-10 text-sm text-muted">
      <p>PromptToInvoice</p>
      <p>United States and Europe · USD and EUR</p>
    </footer>
  )
}
