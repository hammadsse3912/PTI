import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"
import { createSession, hashPassword } from "@/server/auth"
import { createAccount } from "@/server/workspace-service"

export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body) return NextResponse.json({ ok: false, error: "Send an email, name, and password." }, { status: 400 })

  const email = stringField(body.email).toLowerCase()
  const name = stringField(body.name)
  const password = typeof body.password === "string" ? body.password : ""

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return NextResponse.json({ ok: false, error: "Enter a valid email." }, { status: 400 })
  }
  if (!name || name.length > 80) {
    return NextResponse.json({ ok: false, error: "Enter your name." }, { status: 400 })
  }
  if (password.length < 8 || password.length > 200) {
    return NextResponse.json({ ok: false, error: "Use a password of at least 8 characters." }, { status: 400 })
  }

  try {
    const userId = await createAccount({ email, name, passwordHash: hashPassword(password) })
    await createSession(userId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ ok: false, error: "An account with that email already exists." }, { status: 409 })
    }
    return NextResponse.json({ ok: false, error: "Could not create the account." }, { status: 500 })
  }
}

async function readBody(request: Request) {
  try {
    const body = await request.json()
    if (!body || typeof body !== "object") return null
    return body as Record<string, unknown>
  } catch {
    return null
  }
}

function stringField(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}
