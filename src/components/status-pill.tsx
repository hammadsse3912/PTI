import type { DisplayStatus } from "@/lib/types"

const styles: Record<DisplayStatus, string> = {
  draft: "bg-paper-deep text-ink",
  sent: "bg-sea/10 text-sea",
  paid: "bg-pine/10 text-pine",
  overdue: "bg-clay/10 text-clay",
}

const labels: Record<DisplayStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  paid: "Paid",
  overdue: "Overdue",
}

export function StatusPill({ status }: { status: DisplayStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}
