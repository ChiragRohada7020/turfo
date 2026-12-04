import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth/config"
import prisma from "@/lib/prisma"

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = (session.user as any).id
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date(), lastActiveAt: new Date() },
    })
  } catch (e) {
    console.error("[heartbeat] failed", e)
  }
  return NextResponse.json({ ok: true })
}
