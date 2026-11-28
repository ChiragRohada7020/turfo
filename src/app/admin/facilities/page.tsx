"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { Menu, Bell, ChevronDown, LogOut } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { signOut } from "next-auth/react"
import { Badge } from "@/components/ui/badge"

export default function AdminFacilitiesPage() {
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [page, setPage] = useState(1)
  const { data, isLoading } = trpc.admin.facilities.useQuery({ page, limit: 20 })
  const { data: activeData } = trpc.admin.facilities.useQuery({ page: 1, limit: 1, isActive: true })
  const { data: inactiveData } = trpc.admin.facilities.useQuery({ page: 1, limit: 1, isActive: false })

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
      <h1 className="text-2xl font-bold mb-4">Facilities</h1>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Total Facilities</p>
          <p className="text-2xl font-black text-orange-400">{data?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Active</p>
          <p className="text-2xl font-black text-green-400">{activeData?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Inactive</p>
          <p className="text-2xl font-black text-red-400">{inactiveData?.total ?? 0}</p>
        </div>
      </div>
      <Card className="bg-[#131C2E] border-white/10">
        <CardContent className="p-3 sm:p-4">
          {isLoading && <p className="text-slate-400">Loading...</p>}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400">
                <tr>
                  <th className="text-left py-2">Name</th>
                  <th className="text-left py-2">City</th>
                  <th className="text-left py-2">Owner</th>
                  <th className="text-left py-2">Active</th>
                  <th className="text-left py-2">Courts</th>
                  <th className="text-left py-2">Bookings</th>
                </tr>
              </thead>
              <tbody>
                {(data?.facilities || []).map((f: any) => (
                  <tr key={f.id} className="border-t border-white/5">
                    <td className="py-2">{f.name}</td>
                    <td className="py-2">{f.city}</td>
                    <td className="py-2">{f.owner?.name || "-"}</td>
                    <td className="py-2">{f.isActive ? "Yes" : "No"}</td>
                    <td className="py-2">{f._count?.courts ?? 0}</td>
                    <td className="py-2">{f._count?.bookings ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden space-y-3">
            {(data?.facilities || []).map((f: any) => (
              <div key={f.id} className="rounded-xl border border-white/10 bg-[#182238] p-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white">{f.name}</p>
                  <Badge className={f.isActive ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}>{f.isActive ? "Active" : "Inactive"}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1">{f.city}, {f.state}</p>
                <p className="text-xs text-slate-400">Owner: {f.owner?.name || "-"}</p>
                <p className="text-xs text-slate-500 mt-1">Courts: {f._count?.courts ?? 0} · Bookings: {f._count?.bookings ?? 0}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="border-white/10 text-white">Prev</Button>
            <span className="text-xs text-slate-400">Page {data?.page || 1} of {data?.totalPages || 1}</span>
            <Button size="sm" variant="outline" disabled={page >= (data?.totalPages || 1)} onClick={() => setPage((p) => p + 1)} className="border-white/10 text-white">Next</Button>
          </div>
        </CardContent>
      </Card>
    </div>
    </div>
    </div>
  )
}
