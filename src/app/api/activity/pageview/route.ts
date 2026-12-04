import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth/config"
import prisma from "@/lib/prisma"

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = (session.user as any).id
  let body: any = {}
  try { body = await req.json() } catch {}
  const path = typeof body?.path === "string" ? body.path.slice(0, 500) : "/"
  const referrer = typeof body?.referrer === "string" ? body.referrer.slice(0, 500) : null

  // throttle: skip if last PAGE_VIEW for same path within 30s
  try {
    const last = await prisma.userActivity.findFirst({
      where: { userId, type: "PAGE_VIEW" },
      orderBy: { createdAt: "desc" },
    })
    if (last) {
      const meta: any = last.metadata || {}
      if (meta.path === path && Date.now() - new Date(last.createdAt).getTime() < 30000) {
        return NextResponse.json({ ok: true, skipped: true })
      }
    }
    await prisma.userActivity.create({
      data: { userId, type: "PAGE_VIEW", metadata: { path, referrer } as any },
    })
  } catch (e) {
    console.error("[pageview] failed", e)
  }
  return NextResponse.json({ ok: true })
}
