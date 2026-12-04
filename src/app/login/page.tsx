"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { SiteFooter, SiteHeader } from "@/components/site"
import { reloadWorkspace } from "@/lib/store"

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<"register" | "login">("register")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const response = await fetch("/api/workspace", { cache: "no-store" })
      if (!response.ok || cancelled) return
      await reloadWorkspace()
      if (!cancelled) router.replace(destination())
    })()
    return () => {
      cancelled = true
    }
  }, [router])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError("")
    const response = await fetch(mode === "register" ? "/api/auth/register" : "/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, name }),
    })
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    if (!response.ok) {
      setPending(false)
      setError(body?.error || "Could not sign in.")
      return
    }
    await reloadWorkspace()
    router.replace(destination())
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-6 pb-16">
        <h1 className="font-serif text-5xl tracking-tight">{mode === "register" ? "Create an account" : "Sign in"}</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          A new account starts with the Northline Studio sample so you can see a finished workspace. Invoices, clients,
          and business profiles are stored for this account.
        </p>
        <form className="mt-8 space-y-4" onSubmit={(event) => void submit(event)}>
          {mode === "register" ? (
            <label className="field">
              Your name
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
            </label>
          ) : null}
          <label className="field">
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              minLength={8}
              required
            />
          </label>
          {error ? <p className="text-sm text-clay">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Working…" : mode === "register" ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          className="mt-4 text-sm font-semibold text-pine"
          onClick={() => {
            setMode((current) => (current === "register" ? "login" : "register"))
            setError("")
          }}
        >
          {mode === "register" ? "Already have an account? Sign in" : "Need an account? Create one"}
        </button>
        <p className="mt-6 text-sm text-muted">
          <Link href="/" className="hover:text-ink">
            Back to the site
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  )
}

function destination() {
  const next = new URLSearchParams(window.location.search).get("next")
  if (next && next.startsWith("/app") && !next.startsWith("//") && !next.includes("\\")) return next
  return "/app"
}
