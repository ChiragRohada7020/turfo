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

export default function AdminUsersPage() {
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [role, setRole] = useState<string>("")
  const [search, setSearch] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const { data, isLoading } = trpc.admin.users.useQuery({ page, limit: 20, role: role ? (role as any) : undefined, search: search || undefined })
  const { data: playersData } = trpc.admin.users.useQuery({ page: 1, limit: 1, role: "PLAYER" })
  const { data: ownersData } = trpc.admin.users.useQuery({ page: 1, limit: 1, role: "OWNER" })
  const { data: sponsorsData } = trpc.admin.users.useQuery({ page: 1, limit: 1, role: "SPONSOR" })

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
      <h1 className="text-2xl font-bold mb-4">Users</h1>
      <div className="mb-4 flex gap-2">
        <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { setSearch(searchInput); setPage(1) } }} placeholder="Search by name, email or phone..." className="flex-1 rounded-xl border border-white/10 bg-[#131C2E] px-3 py-2 text-sm text-white outline-none focus:border-orange-400/50" />
        <Button size="sm" className="bg-orange-400 text-black font-bold" onClick={() => { setSearch(searchInput); setPage(1) }}>Search</Button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Total Players</p>
          <p className="text-2xl font-black text-orange-400">{playersData?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Total Owners</p>
          <p className="text-2xl font-black text-orange-400">{ownersData?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Total Sponsors</p>
          <p className="text-2xl font-black text-orange-400">{sponsorsData?.total ?? 0}</p>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {["", "PLAYER", "OWNER", "SPONSOR", "ADMIN"].map((r) => (
          <Button key={r} size="sm" variant={role === r ? "default" : "outline"} onClick={() => { setRole(r); setPage(1) }} className={role === r ? "bg-orange-400 text-black" : "border-white/10 text-white"}>
            {r || "All"}
          </Button>
        ))}
      </div>
      <Card className="bg-[#131C2E] border-white/10">
        <CardContent className="p-3 sm:p-4">
          {isLoading && <p className="text-slate-400">Loading...</p>}
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400">
                <tr>
                  <th className="text-left py-2">Name</th>
                  <th className="text-left py-2">Email</th>
                  <th className="text-left py-2">Phone</th>
                  <th className="text-left py-2">Role</th>
                  <th className="text-left py-2">Verified</th>
                </tr>
              </thead>
              <tbody>
                {(data?.users || []).map((u: any) => (
                  <tr key={u.id} className="border-t border-white/5">
                    <td className="py-2"><a href={`/admin/users/${u.id}`} className="text-orange-400 hover:underline">{u.name || "-"}</a></td>
                    <td className="py-2">{u.email || "-"}</td>
                    <td className="py-2">{u.phone || "-"}</td>
                    <td className="py-2"><Badge className="bg-white/10 text-white">{u.role}</Badge></td>
                    <td className="py-2">{u.isVerified ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {(data?.users || []).map((u: any) => (
              <div key={u.id} className="rounded-xl border border-white/10 bg-[#182238] p-3">
                <div className="flex items-center justify-between">
                  <a href={`/admin/users/${u.id}`} className="font-semibold text-orange-400 hover:underline">{u.name || "-"}</a>
                  <Badge className="bg-white/10 text-white">{u.role}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1">{u.email || "-"}</p>
                <p className="text-xs text-slate-400">{u.phone || "-"}</p>
                <p className="text-xs text-slate-500 mt-1">Verified: {u.isVerified ? "Yes" : "No"}</p>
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
