"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"

const starter =
  "10 hours of consulting for Acme Corp at $120/hour, due in 30 days"

export function PromptLauncher() {
  const router = useRouter()
  const [value, setValue] = useState(starter)

  function open(text: string) {
    const prompt = text.trim()
    if (!prompt) return
    router.push(`/app/compose?prompt=${encodeURIComponent(prompt)}`)
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        open(value)
      }}
    >
      <label className="field">
        Describe the work
        <textarea
          value={value}
          rows={4}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              open(value)
            }
          }}
        />
      </label>
      <button className="btn btn-primary" type="submit">
        Draft invoice
      </button>
    </form>
  )
}
