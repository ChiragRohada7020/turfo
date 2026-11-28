"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"
import { Menu, Bell, ChevronDown, LogOut } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { signOut } from "next-auth/react"
import Link from "next/link"

export default function OfferAiInstructionsPage() {
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [direct, setDirect] = useState("")
  const [avail, setAvail] = useState("")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    fetch("/api/admin/offer-ai-instructions").then((r) => r.json()).then((d) => {
      setDirect(d.direct || "")
      setAvail(d.avail || "")
    })
  }, [])

  const save = async () => {
    setSaving(true)
    const res = await fetch("/api/admin/offer-ai-instructions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direct, avail }) })
    setSaving(false)
    setMsg(res.ok ? "Saved" : "Error")
    setTimeout(() => setMsg(""), 2000)
  }

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} mobileOpen={sidebarOpen} onMobileOpenChange={setSidebarOpen} />
      <div className="min-h-screen md:pl-[262px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-white/[0.08] bg-[#0F172A]/90 px-4 backdrop-blur-xl sm:px-6">
          <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-lg border border-white/10 p-2 text-slate-300 md:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-[#182238] px-3 py-2 text-sm text-slate-300 sm:flex">
            <span className="text-xs font-medium">Admin Panel</span>
          </div>
          <div className="ml-auto" />
          <Link href="/notifications" aria-label="Notifications" className="relative rounded-full border border-white/10 bg-[#182238] p-2.5 text-slate-300">
            <Bell className="h-4 w-4" />
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex shrink-0 items-center gap-2 rounded-xl p-1.5 hover:bg-white/5">
                <Avatar className="h-9 w-9 border border-white/10">
                  <AvatarImage src={session?.user?.image || ""} alt={session?.user?.name || "User"} />
                  <AvatarFallback className="bg-orange-500 font-bold text-white">
                    {(session?.user?.name || "U")[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-white/10 bg-[#151E32] text-white">
              <DropdownMenuItem>{session?.user?.email || "Account"}</DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/10" />
              <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/auth/login" })}>
                <LogOut className="mr-2 h-4 w-4" /> Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <div className="p-6">
          <h1 className="text-2xl font-bold mb-6">Offer AI Instructions</h1>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold">Direct Offers (distributed to players)</h2>
              <Textarea value={direct} onChange={(e) => setDirect(e.target.value)} placeholder="Write instructions AI should follow to distribute direct offers to players..." className="min-h-[200px] bg-[#131C2E] border-white/10 text-white" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold">Avail Offers (tasks to unlock)</h2>
              <Textarea value={avail} onChange={(e) => setAvail(e.target.value)} placeholder="Write instructions AI should use to give avail offers to players..." className="min-h-[200px] bg-[#131C2E] border-white/10 text-white" />
            </div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <Button onClick={save} disabled={saving} className="bg-orange-400 text-black font-bold">{saving ? "Saving..." : "Save"}</Button>
            {msg && <span className="text-sm text-slate-400">{msg}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
EOF