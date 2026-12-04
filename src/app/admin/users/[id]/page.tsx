"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"
import { toast } from "@/hooks/use-toast"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts"
import { parseNumeric } from "@/lib/utils"

export default function AdminUserDetailPage() {
  const params = useParams()
  const userId = params.id as string
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [distOpen, setDistOpen] = useState(false)
  const [selectedOffer, setSelectedOffer] = useState("")
  const [quantity, setQuantity] = useState(1)
  const offersData = trpc.offers.adminList.useQuery({ page: 1, limit: 100 })
  const distribute = trpc.admin.distributeCoupons.useMutation({
    onSuccess: (d) => {
      toast({ title: "Distributed", description: `${d.distributed} coupon(s) issued.` })
      setDistOpen(false)
      setQuantity(1)
    },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })
  const { data, isLoading } = trpc.admin.getUser.useQuery({ userId })
  const isOwner = data?.user?.role === "OWNER"
  const isSponsor = data?.user?.role === "SPONSOR"
  const { data: ownerAnalytics } = trpc.admin.ownerAnalytics.useQuery({ userId, months: 12 }, { enabled: !!isOwner })
  const { data: sponsorAnalytics } = trpc.admin.sponsorAnalytics.useQuery({ userId, months: 12 }, { enabled: !!isSponsor })

  if (isLoading) return <div className="min-h-screen bg-[#070d12] text-white p-6">Loading...</div>
  if (!data) return <div className="min-h-screen bg-[#070d12] text-white p-6">User not found.</div>

  const { user, completedBookings, totalMinutes, sports, onlineStatus, lastSeenAt, bestBookingHour, bestBookingDay, preferredSports, totalPageViews30d, topPaths, recentActivities, bookingHourHistogram, bookingDayHistogram } = data

  const hourLabel = (h: number) => {
    if (h == null || Number.isNaN(h)) return "-"
    const ampm = h >= 12 ? "PM" : "AM"
    const hh = h % 12 === 0 ? 12 : h % 12
    return `${hh}:00 ${ampm}`
  }
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const statusColor = onlineStatus === "online" ? "bg-green-500" : onlineStatus === "away" ? "bg-yellow-500" : "bg-gray-500"
  const lastSeenText = lastSeenAt ? new Date(lastSeenAt).toLocaleString() : "Never"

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

          <Card className="bg-[#131C2E] border-white/10 mb-4">
            <CardContent className="p-4 space-y-3 text-sm">
              <h2 className="text-lg font-bold text-white">Activity & Insights</h2>
              <div className="flex items-center gap-2">
                <span className={`inline-block w-3 h-3 rounded-full ${statusColor}`}></span>
                <span className="text-white font-semibold capitalize">{onlineStatus}</span>
                <span className="text-slate-400 text-xs">Last seen: {lastSeenText}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <p className="text-xs text-slate-400">Best booking hour</p>
                  <p className="text-white font-semibold">{hourLabel(bestBookingHour)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Best booking day</p>
                  <p className="text-white font-semibold">{dayNames[bestBookingDay] ?? "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Page views (30d)</p>
                  <p className="text-white font-semibold">{totalPageViews30d}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Preferred sports</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(preferredSports || []).map((s: string) => (
                      <Badge key={s} className="bg-orange-500/20 text-orange-300">{s}</Badge>
                    ))}
                    {(!preferredSports || preferredSports.length === 0) && <span className="text-slate-500">-</span>}
                  </div>
                </div>
              </div>
              {topPaths && topPaths.length > 0 && (
                <div>
                  <p className="text-xs text-slate-400 mb-1">Top paths</p>
                  <ul className="text-xs text-slate-300 space-y-1">
                    {topPaths.map((p: any) => (
                      <li key={p.path} className="flex justify-between">
                        <span className="truncate">{p.path}</span>
                        <span className="text-slate-500">{p.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-400 mb-1">Recent activity</p>
                <div className="space-y-1 max-h-64 overflow-auto">
                  {(recentActivities || []).map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between text-xs border border-white/5 rounded px-2 py-1">
                      <span className="text-white">{String(a.type).replace(/_/g, " ")}</span>
                      <span className="text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                  {(!recentActivities || recentActivities.length === 0) && <p className="text-slate-500 text-xs">No activity.</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-[#131C2E] border-white/10 mb-4">
            <CardContent className="p-4">
              <h2 className="text-lg font-bold mb-3">Booking Patterns</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-400 mb-2">By hour of day</p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(bookingHourHistogram || []).map((v: number, i: number) => ({ hour: i, count: v }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                        <XAxis dataKey="hour" tick={{ fill: "#64748b", fontSize: 10 }} />
                        <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#F97316" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-2">By day of week</p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(bookingDayHistogram || []).map((v: number, i: number) => ({ day: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][i], count: v }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                        <XAxis dataKey="day" tick={{ fill: "#64748b", fontSize: 10 }} />
                        <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#3b82f6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {isOwner && ownerAnalytics && (
            <Card className="bg-[#131C2E] border-white/10 mb-4">
              <CardContent className="p-4 space-y-4">
                <h2 className="text-lg font-bold">Owner Analytics</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div><p className="text-xs text-slate-400">Revenue</p><p className="text-white font-bold">₹{Number(ownerAnalytics.totals?.revenue || 0).toFixed(0)}</p></div>
                  <div><p className="text-xs text-slate-400">Bookings</p><p className="text-white font-bold">{ownerAnalytics.totals?.bookings}</p></div>
                  <div><p className="text-xs text-slate-400">Unique Players</p><p className="text-white font-bold">{ownerAnalytics.totals?.uniquePlayers}</p></div>
                  <div><p className="text-xs text-slate-400">Coupon Redemptions</p><p className="text-white font-bold">{ownerAnalytics.totals?.couponRedemptions}</p></div>
                </div>
                <div className="h-56">
                  <p className="text-xs text-slate-400 mb-2">Revenue & Bookings by Month</p>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ownerAnalytics.byMonth || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} />
                      <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="bookings" fill="#F97316" />
                      <Bar dataKey="revenue" fill="#22c55e" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-400 mb-2">Bookings by Hour</p>
                    <div className="h-40">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={(ownerAnalytics.byHourOfDay || []).map((v: number, i: number) => ({ hour: i, count: v }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                          <XAxis dataKey="hour" tick={{ fill: "#64748b", fontSize: 10 }} />
                          <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#3b82f6" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-2">Top Players</p>
                    <div className="space-y-1 max-h-40 overflow-auto">
                      {(ownerAnalytics.topPlayers || []).map((p: any) => (
                        <div key={p.userId} className="flex items-center justify-between text-xs border border-white/5 rounded px-2 py-1">
                          <span className="text-white">{p.name}</span>
                          <span className="text-slate-400">{p.bookings} bookings · ₹{Number(p.spend).toFixed(0)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {isSponsor && sponsorAnalytics && (
            <Card className="bg-[#131C2E] border-white/10 mb-4">
              <CardContent className="p-4 space-y-4">
                <h2 className="text-lg font-bold">Sponsor Coupon Analytics</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div><p className="text-xs text-slate-400">Distributed</p><p className="text-white font-bold">{sponsorAnalytics.totals?.distributed}</p></div>
                  <div><p className="text-xs text-slate-400">Redeemed</p><p className="text-white font-bold">{sponsorAnalytics.totals?.redeemed}</p></div>
                  <div><p className="text-xs text-slate-400">Expired</p><p className="text-white font-bold">{sponsorAnalytics.totals?.expired}</p></div>
                  <div><p className="text-xs text-slate-400">Rate</p><p className="text-white font-bold">{Math.round((sponsorAnalytics.totals?.redemptionRate || 0) * 100)}%</p></div>
                </div>
                <div className="h-56">
                  <p className="text-xs text-slate-400 mb-2">Coupons by Month</p>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sponsorAnalytics.byMonth || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 10 }} />
                      <YAxis tick={{ fill: "#64748b", fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="distributed" fill="#F97316" />
                      <Bar dataKey="redeemed" fill="#22c55e" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-2">Top Coupons</p>
                  <div className="space-y-1">
                    {(sponsorAnalytics.topCoupons || []).map((c: any) => (
                      <div key={c.offerId} className="flex items-center justify-between text-xs border border-white/5 rounded px-2 py-1">
                        <span className="text-white font-mono">{c.code}</span>
                        <span className="text-slate-400">{c.redeemed}/{c.distributed}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="bg-[#131C2E] border-white/10 mb-4">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold">Distribute Coupon</h2>
                <Dialog open={distOpen} onOpenChange={setDistOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-orange-400 text-black hover:bg-orange-300">Distribute</Button>
                  </DialogTrigger>
                  <DialogContent className="bg-[#131C2E] border-white/10 text-white">
                    <DialogHeader>
                      <DialogTitle>Distribute Coupon to {user.name || "User"}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Offer</Label>
                        <select value={selectedOffer} onChange={(e) => setSelectedOffer(e.target.value)} className="w-full bg-[#182238] border border-white/10 rounded-md px-3 py-2 text-white">
                          <option value="">Select offer</option>
                          {(offersData.data?.offers || []).filter((o: any) => o.isActive).map((o: any) => (
                            <option key={o.id} value={o.id}>{o.code} - {o.title}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Quantity</Label>
                        <Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(parseNumeric(e.target.value))} className="bg-[#182238] border-white/10 text-white" />
                      </div>
                      <Button
                        className="w-full bg-orange-400 text-black hover:bg-orange-300"
                        disabled={!selectedOffer || quantity < 1 || distribute.isPending}
                        onClick={() => distribute.mutate({ userId, offerId: selectedOffer, quantity })}
                      >
                        {distribute.isPending ? "Distributing..." : "Distribute"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <p className="text-xs text-slate-400">Issue available sponsor coupons directly to this user.</p>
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
