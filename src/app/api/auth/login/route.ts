import { NextResponse } from "next/server"
import { createSession, verifyPasswordOrDummy } from "@/server/auth"
import { prisma } from "@/server/db"

export async function POST(request: Request) {
  const body = await readBody(request)
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
  const password = typeof body?.password === "string" ? body.password : ""
  if (!email || !password || password.length > 200) {
    return NextResponse.json({ ok: false, error: "Email or password doesn’t match." }, { status: 401 })
  }

  const user = await prisma.user.findUnique({ where: { email } })
  const matches = verifyPasswordOrDummy(password, user?.passwordHash ?? null)
  if (!user || !matches) {
    return NextResponse.json({ ok: false, error: "Email or password doesn’t match." }, { status: 401 })
  }

  await createSession(user.id)
  return NextResponse.json({ ok: true })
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
