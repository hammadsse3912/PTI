import { Suspense } from "react"
import { Composer } from "./composer"

export default function ComposePage({
  searchParams,
}: {
  searchParams: Promise<{ prompt?: string | string[] }>
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Preparing the draft…</p>}>
      <LoadCompose searchParams={searchParams} />
    </Suspense>
  )
}

async function LoadCompose({
  searchParams,
}: {
  searchParams: Promise<{ prompt?: string | string[] }>
}) {
  const params = await searchParams
  const value = params.prompt
  const initialPrompt = Array.isArray(value) ? (value[0] ?? "") : (value ?? "")
  return <Composer initialPrompt={initialPrompt} />
}
