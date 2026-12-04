"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"

export default function AdminOffersPage() {
  const params = (typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null)
  const sponsorId = params?.get("sponsorId") || undefined
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { data: analytics } = trpc.offers.adminCouponAnalytics.useQuery({ sponsorId, months: 12 })
  const { data: offersData } = trpc.offers.adminList.useQuery({ page: 1, limit: 50 })
  const approveAll = trpc.admin.approveAllSponsors.useMutation({
    onSuccess: (d) => alert(`Approved ${d.approved} sponsor(s)`),
  })

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} mobileOpen={sidebarOpen} onMobileOpenChange={setSidebarOpen} />
      <div className="min-h-screen md:pl-[262px]">
        <div className="p-4 sm:p-6">
          <h1 className="text-2xl font-bold mb-4">Coupon Analytics</h1>
          <Button className="mb-4 bg-green-500 text-black hover:bg-green-400" onClick={() => approveAll.mutate()} disabled={approveAll.isPending}>
            {approveAll.isPending ? "Approving..." : "Approve All Sponsors"}
          </Button>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Distributed</p>
              <p className="text-2xl font-black text-orange-400">{analytics?.totals?.distributed ?? 0}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Redeemed</p>
              <p className="text-2xl font-black text-green-400">{analytics?.totals?.redeemed ?? 0}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Expired</p>
              <p className="text-2xl font-black text-red-400">{analytics?.totals?.expired ?? 0}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
              <p className="text-xs text-slate-400">Redemption Rate</p>
              <p className="text-2xl font-black text-blue-400">{Math.round((analytics?.totals?.redemptionRate ?? 0) * 100)}%</p>
            </div>
          </div>

          <Card className="bg-[#131C2E] border-white/10 mb-4">
            <CardContent className="p-4">
              <h2 className="text-lg font-bold mb-3">Top Coupons</h2>
              <div className="space-y-2">
                {(analytics?.topCoupons || []).map((c: any) => (
                  <div key={c.offerId} className="flex items-center justify-between text-sm border border-white/5 rounded px-3 py-2">
                    <div>
                      <p className="font-mono text-orange-300">{c.code}</p>
                      <p className="text-xs text-slate-400">{c.title} {c.sponsor ? `· ${c.sponsor}` : ""}</p>
                    </div>
                    <p className="text-slate-300">{c.redeemed}/{c.distributed}</p>
                  </div>
                ))}
                {(analytics?.topCoupons?.length || 0) === 0 && <p className="text-slate-400 text-sm">No data.</p>}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-[#131C2E] border-white/10">
            <CardContent className="p-4">
              <h2 className="text-lg font-bold mb-3">All Offers</h2>
              <div className="space-y-2">
                {(offersData?.offers || []).map((o: any) => (
                  <div key={o.id} className="flex items-center justify-between text-sm border border-white/5 rounded px-3 py-2">
                    <div>
                      <p className="font-mono text-orange-300">{o.code}</p>
                      <p className="text-xs text-slate-400">{o.title} · {o.sponsor?.name}</p>
                    </div>
                    <Badge className="bg-white/10 text-white">{o.isActive ? "Active" : "Inactive"}</Badge>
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
