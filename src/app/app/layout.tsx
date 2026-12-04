"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { reloadWorkspace, useWorkspaceState } from "@/lib/store"

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const snapshot = useWorkspaceState()
  const router = useRouter()

  useEffect(() => {
    if (snapshot.status !== "anonymous") return
    const next = window.location.pathname + window.location.search
    router.replace(`/login?next=${encodeURIComponent(next)}`)
  }, [snapshot.status, router])

  if (snapshot.status === "error") {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-6 text-center text-sm text-muted">
        <div>
          <p>{snapshot.error}</p>
          <button className="btn btn-primary mt-4" type="button" onClick={() => void reloadWorkspace()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (snapshot.status !== "ready" || !snapshot.state) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper text-sm text-muted">Opening your workspace…</div>
    )
  }

  return (
    <AppShell state={snapshot.state} email={snapshot.email}>
      {children}
    </AppShell>
  )
}
