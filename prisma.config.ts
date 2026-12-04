import { readFileSync } from "node:fs"
import { defineConfig } from "prisma/config"

function loadLocalEnv() {
  try {
    const text = readFileSync(new URL("./.env", import.meta.url), "utf8")
    for (const line of text.split("\n")) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith("#")) continue
      const index = trimmed.indexOf("=")
      if (index === -1) continue
      const key = trimmed.slice(0, index).trim()
      let value = trimmed.slice(index + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (process.env[key] === undefined) process.env[key] = value
    }
  } catch {
    // Prisma still works when DATABASE_URL is already in the environment.
  }
}

loadLocalEnv()

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/prompt_to_invoice?schema=public",
  },
})
