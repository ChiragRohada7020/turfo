"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"
import { Menu, Bell, LogOut } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { signOut } from "next-auth/react"
import Link from "next/link"
import { useSession } from "next-auth/react"

export default function PendingOwnersPage() {
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [page, setPage] = useState(1)
  const { data, isLoading, refetch } = trpc.admin.users.useQuery({ page, limit: 50, role: "OWNER" })
  const verify = trpc.admin.verifyOwner.useMutation({ onSuccess: () => refetch() })

  const pending = (data?.users || []).filter((u: any) => !u.isVerified)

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
        <div className="p-4 sm:p-6">
          <h1 className="text-2xl font-bold mb-4">Pending Owners</h1>
          <Card className="bg-[#131C2E] border-white/10">
            <CardContent className="p-4">
              {isLoading && <p className="text-slate-400">Loading...</p>}
              <div className="space-y-3">
                {pending.map((u: any) => (
                  <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#182238] p-3">
                    <div>
                      <p className="font-semibold text-white">{u.name || "-"}</p>
                      <p className="text-xs text-slate-400">{u.email || "-"} · {u.phone || "-"}</p>
                      <Badge className="mt-1 bg-yellow-500/20 text-yellow-400">Pending</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-500 text-white" disabled={verify.isPending} onClick={() => verify.mutate({ userId: u.id, action: "VERIFY" })}>Approve</Button>
                      <Button size="sm" variant="outline" className="border-red-500/30 text-red-400" disabled={verify.isPending} onClick={() => verify.mutate({ userId: u.id, action: "REJECT" })}>Reject</Button>
                    </div>
                  </div>
                ))}
                {pending.length === 0 && !isLoading && <p className="text-slate-400 text-sm">No pending owners.</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    </div>
  )
}
