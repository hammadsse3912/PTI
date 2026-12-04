"use client"

import { useEffect, useSyncExternalStore } from "react"
import type { Business, Currency, Draft, InvoiceStatus, PlanId, Workspace } from "@/lib/types"

export type WorkspaceSnapshot = {
  status: "loading" | "anonymous" | "ready" | "error"
  state: Workspace | null
  email: string | null
  error: string | null
}

const SERVER_SNAPSHOT: WorkspaceSnapshot = {
  status: "loading",
  state: null,
  email: null,
  error: null,
}

let snapshot: WorkspaceSnapshot = SERVER_SNAPSHOT
let loadPromise: Promise<void> | null = null
const listeners = new Set<() => void>()

function emit(next: WorkspaceSnapshot) {
  snapshot = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useWorkspaceState() {
  const current = useSyncExternalStore(subscribe, () => snapshot, () => SERVER_SNAPSHOT)
  useEffect(() => {
    void ensureLoaded()
  }, [])
  return current
}

export function reloadWorkspace() {
  loadPromise = null
  emit(SERVER_SNAPSHOT)
  return ensureLoaded()
}

export function markSignedOut() {
  loadPromise = Promise.resolve()
  emit({ status: "anonymous", state: null, email: null, error: null })
}

function ensureLoaded() {
  if (loadPromise) return loadPromise
  loadPromise = (async () => {
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" })
      if (response.status === 401) {
        emit({ status: "anonymous", state: null, email: null, error: null })
        return
      }
      const body = (await response.json()) as { email?: string; workspace?: Workspace; error?: string }
      if (!response.ok || !body.workspace) {
        throw new Error(body.error || "Could not load your workspace.")
      }
      emit({ status: "ready", state: body.workspace, email: body.email ?? null, error: null })
    } catch (error) {
      loadPromise = null
      emit({
        status: "error",
        state: null,
        email: null,
        error: error instanceof Error ? error.message : "Could not load your workspace.",
      })
    }
  })()
  return loadPromise
}

type Mutation = { ok: true; id?: string } | { ok: false; error: string }

async function mutate(body: Record<string, unknown>): Promise<Mutation> {
  try {
    const response = await fetch("/api/workspace", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = (await response.json().catch(() => null)) as
      | { ok: true; workspace: Workspace; email?: string; id?: string }
      | { ok: false; error?: string }
      | null
    if (!response.ok || !data || data.ok === false) {
      return { ok: false, error: data && "error" in data && data.error ? data.error : "Could not save that change." }
    }
    emit({ status: "ready", state: data.workspace, email: data.email ?? snapshot.email, error: null })
    return { ok: true, id: data.id }
  } catch {
    return { ok: false, error: "Could not reach the server." }
  }
}

export function saveInvoice(draft: Draft, status: InvoiceStatus) {
  return mutate({ action: "saveInvoice", draft, status }).then((result) =>
    result.ok && result.id ? { ok: true as const, id: result.id } : { ok: false as const, error: result.ok ? "Could not save that invoice." : result.error },
  )
}

export function deleteInvoice(id: string) {
  return mutate({ action: "deleteInvoice", id })
}

export function saveClient(input: { id?: string; name: string; email: string; address: string; currency: Currency }) {
  return mutate({ action: "saveClient", ...input })
}

export function deleteClient(id: string) {
  return mutate({ action: "deleteClient", id })
}

export function saveBusiness(business: Business) {
  return mutate({ action: "saveBusiness", business })
}

export function createBusiness() {
  return mutate({ action: "createBusiness" })
}

export function setActiveBusiness(id: string) {
  return mutate({ action: "setActiveBusiness", id })
}

export function setPlan(plan: PlanId) {
  return mutate({ action: "setPlan", plan })
}

export function setOwnerName(ownerName: string) {
  return mutate({ action: "setOwnerName", ownerName })
}

export function dismissWelcome() {
  return mutate({ action: "dismissWelcome" })
}

export function resetSample() {
  return mutate({ action: "resetSample" })
}

export function startFresh() {
  return mutate({ action: "startFresh" })
}
