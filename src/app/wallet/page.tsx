"use client"

import { useState } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Wallet, Clock, Activity, Banknote, Users } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import { trpc } from "@/lib/trpc"
import { Sidebar } from "@/components/layout/Sidebar"

export default function WalletPage() {
  const { data: session, status } = useSession()
  const { data: earnings } = trpc.cashfree.ownerEarnings.useQuery()
  const { data: payoutsData, isLoading } = trpc.cashfree.ownerPayouts.useQuery(
    { page: 1, limit: 20 },
    { enabled: !!session?.user?.id }
  )

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d12]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-lime-400 border-t-transparent" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d12] px-4 text-white">
        <div className="max-w-md w-full bg-[#111a22] border border-white/10 rounded-2xl p-8 text-center">
          <Wallet className="w-12 h-12 text-orange-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold">Sign In Required</h1>
          <p className="mt-2 text-sm text-slate-400">Please sign in to view your wallet.</p>
          <Button asChild className="mt-6 w-full bg-orange-400 font-bold text-black hover:bg-orange-300">
            <a href="/auth/login?callbackUrl=/wallet">Sign In</a>
          </Button>
        </div>
      </div>
    )
  }

  const payouts = payoutsData?.payouts || []
  const totalEarnings = earnings?.totalRevenue || 0
  const totalBookings = earnings?.bookingCount || 0
  const playerCount = earnings?.playerCount || 0

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} />
      <div className="md:pt-0 md:pl-[262px] p-4 sm:p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Wallet</h1>
          <p className="text-sm text-slate-400">Manage your earnings and payouts</p>
        </div>

        {/* Overview cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          <Card className="bg-[#111a22] border-white/10 p-5 rounded-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Total Earnings</p>
                <p className="text-2xl font-bold text-orange-300 mt-1">{formatCurrency(totalEarnings)}</p>
              </div>
              <Banknote className="h-6 w-6 text-orange-400" />
            </div>
          </Card>
          <Card className="bg-[#111a22] border-white/10 p-5 rounded-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Total Bookings</p>
                <p className="text-2xl font-bold text-white mt-1">{totalBookings}</p>
              </div>
              <Activity className="h-6 w-6 text-blue-400" />
            </div>
          </Card>
          <Card className="bg-[#111a22] border-white/10 p-5 rounded-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Players Served</p>
                <p className="text-2xl font-bold text-white mt-1">{playerCount}</p>
              </div>
              <Users className="h-6 w-6 text-green-400" />
            </div>
          </Card>
          <Card className="bg-[#111a22] border-white/10 p-5 rounded-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Pending Payouts</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  {formatCurrency(payouts.filter((p: any) => p.payoutStatus === "PENDING").reduce((acc: number, p: any) => acc + Number(p.ownerPayout || 0), 0))}
                </p>
              </div>
              <Clock className="h-6 w-6 text-amber-400" />
            </div>
          </Card>
        </div>

        {/* Payout history */}
        <Card className="bg-[#111a22] border-white/10 rounded-2xl overflow-hidden">
          <CardContent className="p-0">
            <div className="p-5 border-b border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Payout History</h3>
                <p className="text-xs text-slate-500">{payouts.length} transactions</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/10 bg-[#182238]">
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase">Booking</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase">Facility</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase">Amount</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase">Status</th>
                    <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-4 text-center text-slate-500">Loading...</td>
                    </tr>
                  ) : payouts.length > 0 ? (
                    payouts.map((p: any) => (
                      <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-5 py-3 text-sm text-white">
                          {p.booking?.id?.slice(-8) || "—"}
                        </td>
                        <td className="px-5 py-3 text-sm text-slate-300">
                          {p.booking?.facility?.name || "—"}
                        </td>
                        <td className="px-5 py-3 text-sm font-bold text-white">
                          {formatCurrency(Number(p.ownerPayout || 0))}
                        </td>
                        <td className="px-5 py-3">
                          <Badge
                            className={p.payoutStatus === "SUCCEEDED" ? "bg-green-500/15 text-green-300" : p.payoutStatus === "PENDING" ? "bg-amber-500/15 text-amber-300" : "bg-slate-500/15 text-slate-300"}
                          >
                            {p.payoutStatus}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-sm text-slate-400">
                          {new Date(p.createdAt).toLocaleDateString("en-IN")}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                        No payouts yet. Earnings will appear here once bookings are completed.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
