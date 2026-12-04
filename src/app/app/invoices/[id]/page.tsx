import { Suspense } from "react"
import { InvoiceDetail } from "./detail"

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading invoice…</p>}>
      <LoadInvoice params={params} />
    </Suspense>
  )
}

async function LoadInvoice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <InvoiceDetail id={id} />
}
