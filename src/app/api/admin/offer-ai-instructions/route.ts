import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth/config"
import fs from "fs"
import path from "path"

const FILE = path.join(process.cwd(), "data", "offer-ai-instructions.json")

function readData() {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")) } catch { return { direct: "", avail: "" } }
}
function writeData(data: any) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2))
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if ((session?.user as any)?.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  return NextResponse.json(readData())
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if ((session?.user as any)?.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  const body = await req.json()
  const data = { direct: body.direct || "", avail: body.avail || "" }
  writeData(data)
  return NextResponse.json({ ok: true })
}
