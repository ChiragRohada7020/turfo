"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"

export default function AdminUserDetailPage() {
  const params = useParams()
  const userId = params.id as string
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { data, isLoading } = trpc.admin.getUser.useQuery({ userId })

  if (isLoading) return <div className="min-h-screen bg-[#070d12] text-white p-6">Loading...</div>
  if (!data) return <div className="min-h-screen bg-[#070d12] text-white p-6">User not found.</div>

  const { user, completedBookings, totalMinutes, sports } = data

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} mobileOpen={sidebarOpen} onMobileOpenChange={setSidebarOpen} />
      <div className="min-h-screen md:pl-[262px]">
        <div className="p-4 sm:p-6">
          <Button variant="outline" className="mb-4 border-white/10 text-white" onClick={() => window.history.back()}>← Back</Button>
          <h1 className="text-2xl font-bold mb-4">{user.name || "User"}</h1>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Total Bookings</p>
              <p className="text-2xl font-black text-orange-400">{user._count?.bookings ?? 0}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Completed</p>
              <p className="text-2xl font-black text-green-400">{completedBookings}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Total Minutes</p>
              <p className="text-2xl font-black text-blue-400">{totalMinutes}</p>
            </div>
          </div>

          <Card className="bg-[#131C2E] border-white/10 mb-4">
            <CardContent className="p-4 space-y-2 text-sm">
              <p><span className="text-slate-400">Email:</span> {user.email || "-"}</p>
              <p><span className="text-slate-400">Phone:</span> {user.phone || "-"}</p>
              <p><span className="text-slate-400">Role:</span> <Badge className="bg-white/10 text-white">{user.role}</Badge></p>
              <p><span className="text-slate-400">City:</span> {user.city || "-"}, {user.state || "-"}</p>
              <p><span className="text-slate-400">Verified:</span> {user.isVerified ? "Yes" : "No"}</p>
              <p><span className="text-slate-400">CIBIL Score:</span> {user.cibilScore ?? "-"}</p>
              <p><span className="text-slate-400">Joined:</span> {new Date(user.createdAt).toLocaleDateString()}</p>
              {sports.length > 0 && <p><span className="text-slate-400">Venues visited:</span> {sports.join(", ")}</p>}
            </CardContent>
          </Card>

          <Card className="bg-[#131C2E] border-white/10">
            <CardContent className="p-4">
              <h2 className="text-lg font-bold mb-3">Booking History</h2>
              {user.bookings.length === 0 && <p className="text-slate-400 text-sm">No bookings.</p>}
              <div className="space-y-2">
                {user.bookings.map((b: any) => (
                  <div key={b.id} className="rounded-xl border border-white/10 bg-[#182238] p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-white">{b.facility?.name || "-"}</p>
                      <Badge className="bg-white/10 text-white">{b.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-400">{new Date(b.startTime).toLocaleString()} → {new Date(b.endTime).toLocaleTimeString()}</p>
                    <p className="text-xs text-slate-500">Duration: {b.duration} min · Amount: ₹{Number(b.totalPrice).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
