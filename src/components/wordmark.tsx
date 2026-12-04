import Link from "next/link"

export function Wordmark({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 text-ink">
      <span className="grid h-8 w-8 place-items-center rounded-[7px] bg-ink font-sans text-[13px] font-semibold tracking-tight text-paper">
        P/
      </span>
      <span className="font-serif text-[1.2rem] leading-none tracking-tight">PromptToInvoice</span>
    </Link>
  )
}
